import { readFile } from "node:fs/promises";
import { join } from "node:path";

function parseMallocInfo(xml: string) {
  // Only the totals after the final heap cover all arenas.
  const totals = xml.slice(xml.lastIndexOf("</heap>") + "</heap>".length);
  function bytes(pattern: RegExp) {
    const size = totals.match(pattern)?.[1];
    if (size === undefined) throw new Error("Missing malloc_info total");
    return Number(size);
  }

  const arenaBytes = bytes(/<system type="current" size="(\d+)"/);
  const freeBytes =
    bytes(/<total type="fast" count="\d+" size="(\d+)"/) +
    bytes(/<total type="rest" count="\d+" size="(\d+)"/);
  const mmapBytes = bytes(/<total type="mmap" count="\d+" size="(\d+)"/);
  return {
    arenas: xml.match(/<heap nr=/g)?.length ?? 0,
    arenaBytes,
    freeBytes,
    usedEstimateBytes: arenaBytes - freeBytes,
    mmapBytes,
  };
}

function parseSmapsRollup(text: string) {
  function bytes(field: string) {
    const value = text.match(new RegExp(`^${field}:\\s+(\\d+) kB$`, "m"))?.[1];
    return value === undefined ? null : Number(value) * 1024;
  }
  return {
    rssBytes: bytes("Rss"),
    anonymousBytes: bytes("Anonymous"),
    privateDirtyBytes: bytes("Private_Dirty"),
    swapBytes: bytes("Swap"),
  };
}

export function createNativeMemoryMonitor() {
  if (process.platform !== "linux") return;

  const allocator = process.env.LD_PRELOAD?.split(/[:\s]+/).includes("/lib64/libjemalloc.so.2")
    ? "jemalloc"
    : "glibc";
  let mallocInfo: (() => string) | undefined;
  if (allocator === "glibc") {
    try {
      // Load the host's binary at runtime, outside the Next.js bundle.
      const addon: { exports: unknown } = { exports: {} };
      process.dlopen(addon, join(process.cwd(), "build/malloc-info.node"));
      if (typeof addon.exports !== "function") throw new Error("Invalid malloc_info module");
      mallocInfo = addon.exports as () => string;
    } catch (error) {
      console.warn("[next-memory] malloc_info unavailable", error);
    }
  }

  return async function sampleNativeMemory() {
    let glibc = null;
    let smaps = null;
    try {
      if (mallocInfo) glibc = parseMallocInfo(mallocInfo());
    } catch (error) {
      console.warn("[next-memory] malloc_info failed", error);
    }
    try {
      smaps = parseSmapsRollup(await readFile("/proc/self/smaps_rollup", "utf8"));
    } catch (error) {
      console.warn("[next-memory] smaps_rollup unavailable", error);
    }
    return { allocator, glibc, smaps };
  };
}
