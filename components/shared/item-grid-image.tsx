import Image from "next/image";

import { cn } from "@/lib/utils/class-name";

/**
 * 게임 창고에서 차지하는 칸 모양 그대로(1×2 는 세로로). 자리는 className 으로 고정해서 줄 높이와 이름 위치가 늘 같음.
 * 이름은 옆에 글자로 있으므로 그림은 장식 처리
 */
export function ItemGridImage({ item, width, className }: { item: { image: string; width: number; height: number }; width?: number; className: string }) {
  return (
    <span style={{ width }} className={cn("flex shrink-0 items-center justify-center", className)}>
      <Image src={item.image} alt="" width={item.width * 64} height={item.height * 64} unoptimized className="h-auto max-h-full w-auto max-w-full rounded-sm" />
    </span>
  );
}
