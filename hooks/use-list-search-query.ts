"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

export function useListSearchQuery() {
  const urlQuery = useSearchParams().get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);

  useEffect(() => {
    // A navigation snapshot can arrive after another keystroke.
    if ((new URLSearchParams(window.location.search).get("q") ?? "") === urlQuery) {
      setQuery(urlQuery);
    }
  }, [urlQuery]);

  function updateQuery(value: string) {
    setQuery(value);
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    if (url.href !== window.location.href) {
      window.history.replaceState(null, "", url);
    }
  }

  return [query, updateQuery] as const;
}
