"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useTransientNotice() {
  const [notice, setNotice] = useState("");
  const timeout = useRef<number | undefined>(undefined);

  const clearNotice = useCallback(() => {
    window.clearTimeout(timeout.current);
    timeout.current = undefined;
    setNotice("");
  }, []);

  const showNotice = useCallback((message: string) => {
    window.clearTimeout(timeout.current);
    setNotice(message);
    timeout.current = window.setTimeout(clearNotice, 2200);
  }, [clearNotice]);

  useEffect(() => () => window.clearTimeout(timeout.current), []);

  return { notice, showNotice, clearNotice };
}
