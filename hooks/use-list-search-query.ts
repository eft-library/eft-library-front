"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { replaceQueryParams } from "@/lib/utils/replace-query-params";

type QueryParams = Record<string, string | null>;

interface ListSearchOptions {
  submit?: boolean;
  legacyWord?: boolean;
  maxLength?: number;
  scope?: string;
  write?: (values: QueryParams) => void;
}

function readQuery(
  params: Pick<URLSearchParams, "get">,
  legacyWord: boolean,
  maxLength?: number,
) {
  const value = params.get("q") ?? (legacyWord ? params.get("word") : null) ?? "";
  return maxLength === undefined ? value : value.slice(0, maxLength);
}

export function useListSearchQuery({
  submit = false,
  legacyWord = false,
  maxLength,
  scope,
  write = replaceQueryParams,
}: ListSearchOptions = {}) {
  const urlQuery = readQuery(useSearchParams(), legacyWord, maxLength);
  const [input, setInput] = useState({ scope, urlQuery, value: urlQuery });
  const sameInputSource = input.scope === scope && (!submit || input.urlQuery === urlQuery);
  const query = sameInputSource ? input.value : urlQuery;

  useEffect(() => {
    // Ignore a router snapshot that arrived after a newer URL update.
    if (readQuery(new URLSearchParams(window.location.search), legacyWord, maxLength) === urlQuery) {
      setInput((current) => {
        if (submit && current.scope === scope && current.urlQuery === urlQuery) return current;
        return { scope, urlQuery, value: urlQuery };
      });
    }
  }, [legacyWord, maxLength, scope, submit, urlQuery]);

  function commitQuery(value: string, params: QueryParams = {}, writeParams = write) {
    setInput({ scope, urlQuery, value });
    writeParams({ ...params, ...(legacyWord ? { word: null } : {}), q: value });
  }

  function updateQuery(value: string) {
    if (submit) setInput({ scope, urlQuery, value });
    else commitQuery(value);
  }

  return [query, updateQuery, urlQuery, commitQuery] as const;
}
