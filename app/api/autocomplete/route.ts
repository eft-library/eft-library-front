import { NextResponse } from "next/server";

import { getHomeMenu } from "@/features/home/api";

// The search index is ~1.7 MB of JSON. It used to be embedded in every page
// through the root layout; the header now requests it on first search focus.
export async function GET() {
  const { autocomplete_items } = await getHomeMenu();

  return NextResponse.json(autocomplete_items, {
    headers: {
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
