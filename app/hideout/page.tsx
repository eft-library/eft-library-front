import { connection } from "next/server";

import { HideoutRoute } from "@/features/hideout/route";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "타르코프 은신처",
  description:
    "Escape from Tarkov 은신처 시설별 건설 조건과 필요 아이템, 모을 재료 목록, 제작 이익을 한 화면에서 확인합니다.",
  path: "/hideout",
});

export default async function Page() {
  await connection();
  return <HideoutRoute />;
}
