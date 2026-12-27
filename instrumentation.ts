import { PHASE_PRODUCTION_BUILD } from "next/constants";

export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD ||
    process.env.EFT_MEMORY_LOG === "0"
  ) return;

  const { startMemoryMonitor } = await import("./lib/server/memory-monitor");
  startMemoryMonitor();
}
