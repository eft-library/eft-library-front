import { getStationSVG } from "@/assets/hideout/hideoutSvg";
import { cn } from "@/lib/utils/class-name";

/** 시설 아이콘. 색은 글자색을 따라감 */
export function StationIcon({ id, size, className }: { id: string; size: number; className?: string }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className={cn("grid shrink-0 place-items-center", className)}>
      {getStationSVG(id, size, size, "currentColor")}
    </span>
  );
}
