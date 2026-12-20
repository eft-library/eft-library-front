"use client";

import { useEffect, useState } from "react";

type WakeLockStatus = "off" | "requesting" | "active" | "paused" | "unavailable";

export function useScreenWakeLock(enabled: boolean): WakeLockStatus {
  const [status, setStatus] = useState<WakeLockStatus>("requesting");

  useEffect(() => {
    if (!enabled) return;

    let disposed = false;
    let pending = false;
    let lock: WakeLockSentinel | null = null;

    async function acquire() {
      if (disposed || pending || (lock && !lock.released)) return;

      if (typeof navigator.wakeLock?.request !== "function") {
        setStatus("unavailable");
        return;
      }

      if (document.visibilityState !== "visible") {
        setStatus("paused");
        return;
      }

      pending = true;
      setStatus("requesting");
      let releasedWhileHidden = false;

      try {
        const acquired = await navigator.wakeLock.request("screen");

        if (disposed || document.visibilityState !== "visible") {
          releasedWhileHidden = !disposed;
          await acquired.release().catch(() => undefined);
          if (!disposed) setStatus("paused");
          return;
        }

        lock = acquired;
        setStatus(acquired.released ? "unavailable" : "active");

        acquired.addEventListener(
          "release",
          () => {
            if (disposed || lock !== acquired) return;

            lock = null;
            setStatus(
              document.visibilityState === "visible" ? "unavailable" : "paused",
            );
          },
          { once: true },
        );
      } catch {
        if (!disposed) {
          setStatus(
            document.visibilityState === "visible" ? "unavailable" : "paused",
          );
        }
      } finally {
        pending = false;
        if (releasedWhileHidden && !disposed && document.visibilityState === "visible") {
          void acquire();
        }
      }
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void acquire();
      } else {
        setStatus("paused");
        if (lock) {
          const previous = lock;
          lock = null;
          void previous.release().catch(() => undefined);
        }
      }
    }

    // Browsers release screen wake locks when a document is hidden.
    document.addEventListener("visibilitychange", handleVisibility);
    void acquire();

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      if (lock) void lock.release().catch(() => undefined);
    };
  }, [enabled]);

  return enabled ? status : "off";
}
