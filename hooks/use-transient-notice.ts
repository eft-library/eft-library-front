"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useTransientNotice(duration = 2200) {
  const [notice, setNotice] = useState("");
  const timeout = useRef<number | undefined>(undefined);

  const clearNotice = useCallback(() => {
    window.clearTimeout(timeout.current);
    timeout.current = undefined;
    setNotice("");
  }, []);

  const showNotice = useCallback(
    (message: string) => {
      window.clearTimeout(timeout.current);
      setNotice(message);
      timeout.current = window.setTimeout(clearNotice, duration);
    },
    [clearNotice, duration],
  );

  useEffect(() => () => window.clearTimeout(timeout.current), []);

  return { notice, showNotice, clearNotice };
}
