import { subscribe } from "node:diagnostics_channel";
import type { IncomingMessage, ServerResponse } from "node:http";
import { constants, monitorEventLoopDelay, PerformanceObserver } from "node:perf_hooks";
import { createNativeMemoryMonitor } from "./native-memory";

const INTERVAL_MS = 5 * 60 * 1000;
let started = false;

function requestGroup(url: string) {
  if (url.startsWith("/_next/image?")) return "image";
  if (url.startsWith("/static/") || url.startsWith("/api/static/")) return "static";
  return "other";
}

function counters() {
  return { requests: 0, active: 0, peakActive: 0 };
}

export function startMemoryMonitor() {
  if (started) return;
  started = true;

  const traffic = { image: counters(), static: counters(), other: counters() };
  subscribe("http.server.request.start", (event) => {
    const { request, response } = event as {
      request: IncomingMessage;
      response: ServerResponse;
    };
    const group = traffic[requestGroup(request.url ?? "")];
    group.requests++;
    group.active++;
    group.peakActive = Math.max(group.peakActive, group.active);
    response.once("close", () => { group.active--; });
  });

  let majorGcCount = 0;
  let heapUsedAfterMajorGc: number | null = null;
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const { detail } = entry as typeof entry & { detail: { kind: number } };
      if (detail.kind !== constants.NODE_PERFORMANCE_GC_MAJOR) continue;
      majorGcCount++;
      heapUsedAfterMajorGc = process.memoryUsage().heapUsed;
    }
  });
  observer.observe({ entryTypes: ["gc"] });

  const sampleNativeMemory = createNativeMemoryMonitor();
  const eventLoopDelay = monitorEventLoopDelay({ resolution: 20 });
  eventLoopDelay.enable();

  async function report() {
    const sample = {
      pid: process.pid,
      uptimeSeconds: Math.round(process.uptime()),
      ...process.memoryUsage(),
      peakRss: process.resourceUsage().maxRSS * 1024,
      eventLoopP99Ms: eventLoopDelay.count ? eventLoopDelay.percentile(99) / 1e6 : null,
      majorGcCount,
      heapUsedAfterMajorGc,
      traffic: structuredClone(traffic),
    };
    eventLoopDelay.reset();
    majorGcCount = 0;
    heapUsedAfterMajorGc = null;
    for (const group of Object.values(traffic)) {
      group.requests = 0;
      group.peakActive = group.active;
    }

    const native = await sampleNativeMemory?.();
    process.stdout.write(`[next-memory] ${JSON.stringify({ ...sample, native })}\n`);
  }

  report();
  setInterval(report, INTERVAL_MS).unref();
}
