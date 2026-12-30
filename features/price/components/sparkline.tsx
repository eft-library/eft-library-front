import { cn } from "@/lib/utils/class-name";

/** 목록 안의 작은 가격 흐름 선. 숫자는 옆 칸과 자세히 보기에 있어서 장식으로만 씀 */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const points = values.map((value, index) => [
    2 + (index / (values.length - 1)) * 60,
    range ? 21 - ((value - min) / range) * 18 : 12,
  ]);
  const [endX, endY] = points[points.length - 1];

  return (
    <svg viewBox="0 0 66 24" aria-hidden="true" className={cn("h-6 w-[66px] shrink-0", className)}>
      <polyline
        points={points.map((point) => point.map((value) => value.toFixed(1)).join(",")).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        className="text-gray-400 dark:text-gray-500"
      />
      <circle cx={endX} cy={endY} r="2.5" className="fill-accent" />
    </svg>
  );
}
