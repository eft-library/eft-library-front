"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { replaceQueryParams } from "@/lib/utils/replace-query-params";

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
    replaceQueryParams({ q: value });
  }

  return [query, updateQuery] as const;
}
