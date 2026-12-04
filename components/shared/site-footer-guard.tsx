"use client";

import { usePathname } from "next/navigation";

import { SiteFooter } from "@/components/shared/site-footer";
import { isLiveMapPath } from "@/lib/config/live-map-path";

export function SiteFooterGuard() {
  const pathname = usePathname();

  if (isLiveMapPath(pathname)) {
    return null;
  }

  return <SiteFooter />;
}
