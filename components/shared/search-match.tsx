import { Fragment } from "react";

export function SearchMatch({ text, query }: { text: string; query: string }) {
  const keyword = query.trim();
  if (!keyword) return text;

  const literal = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${literal})`, "giu"));
  if (parts.length === 1) return text;

  return parts.map((part, index) => (
    index % 2 === 1 ? (
      <mark key={index} className="rounded-sm bg-amber-200 text-amber-950 dark:bg-amber-400/35 dark:text-amber-50">
        {part}
      </mark>
    ) : <Fragment key={index}>{part}</Fragment>
  ));
}
