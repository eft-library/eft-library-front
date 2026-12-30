import { notFound } from "next/navigation";

import { HideoutPage } from "@/features/hideout/components/hideout-page";
import { getUserLocale } from "@/i18n/locale";
import { getHideoutCatalog } from "./catalog";

/** 시설 하나의 주소(/hideout/vents)로도, 시설 없이(/hideout)도 같은 화면 */
export async function HideoutRoute({ stationId }: { stationId?: string }) {
  const locale = await getUserLocale();
  const catalog = await getHideoutCatalog(locale);
  if (stationId && !catalog.stations.some(({ slug }) => slug === stationId)) notFound();

  return <HideoutPage catalog={catalog} initialStation={stationId ?? catalog.stations[0].slug} locale={locale} />;
}
