import { Suspense } from "react";
import { getItemInfo } from "@/features/item-info/api";
import { DetailRouteFallback } from "@/components/shared/detail-route-fallback";
import { ItemInfoRoute } from "@/features/item-info/route";
import { createPageMetadata, fallbackMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  try {
    const { id } = await params;
    const item = await getItemInfo(id);
    const name = item.name_ko || item.name_en;
    const hasMemo = [item.memo_ko, item.memo_en, item.memo_ja].some((memo) => Boolean(memo?.trim()));

    return createPageMetadata({
      title: `타르코프 ${name}`,
      description: `Escape from Tarkov ${name}. 무기, 방어구, 의료품, 탄약, 모딩 부품, 퀘스트 아이템 등 아이템 정보와 상인 교환, 은신처 제작, 퀘스트 재료 및 보상 정보를 제공합니다.`,
      path: `/item/info/${id}`,
      image: item.image,
      noIndex: !hasMemo,
    });
  } catch {
    return { ...fallbackMetadata(), robots: { index: false, follow: false } };
  }
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<DetailRouteFallback />}>
      <PageContent params={params} />
    </Suspense>
  );
}

async function PageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <ItemInfoRoute itemId={id} />;
}
