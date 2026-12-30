"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { Locale } from "@/i18n/config";
import { formatPrice } from "@/lib/utils/format-price";

const intlLocale: Record<Locale, string> = { ko: "ko-KR", en: "en-US", ja: "ja-JP" };

export interface PriceChartPoint {
  time: number;
  price: number;
}

function getTicks(points: PriceChartPoint[], hourly: boolean) {
  const start = points[0].time;
  const end = points[points.length - 1].time;
  const day = new Date(start);
  day.setHours(0, 0, 0, 0);
  const step = hourly ? 6 : 24 * Math.max(1, Math.ceil((end - start) / 86_400_000 / 6));
  const ticks: number[] = [];
  for (const at = day; at.getTime() <= end; at.setHours(at.getHours() + step)) {
    if (at.getTime() >= start) ticks.push(at.getTime());
  }
  return ticks;
}

/** 가격 흐름: 값 하나짜리 선이라 색은 강조색 하나, 채움은 옅은 단색 */
export default function PriceChart({ points, hourly, locale }: { points: PriceChartPoint[]; hourly: boolean; locale: Locale }) {
  const language = intlLocale[locale];
  const tick = new Intl.DateTimeFormat(language, hourly ? { hour: "2-digit", minute: "2-digit", hour12: false } : { month: "numeric", day: "numeric" });
  const full = new Intl.DateTimeFormat(language, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  const compact = new Intl.NumberFormat(language, { notation: "compact", maximumFractionDigits: 1 });

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis
          dataKey="time"
          type="number"
          scale="time"
          domain={["dataMin", "dataMax"]}
          ticks={getTicks(points, hourly)}
          tickFormatter={(value: number) => tick.format(value)}
          tick={{ fill: "currentColor", fontSize: 12 }}
          tickLine={false}
          axisLine={{ stroke: "var(--line)" }}
          minTickGap={12}
        />
        <YAxis
          width={48}
          domain={["auto", "auto"]}
          tickCount={4}
          tickFormatter={(value: number) => compact.format(value)}
          tick={{ fill: "currentColor", fontSize: 12 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          isAnimationActive={false}
          cursor={{ stroke: "var(--accent)", strokeWidth: 1 }}
          content={({ active, payload }) => {
            const point = active ? (payload?.[0]?.payload as PriceChartPoint | undefined) : undefined;
            if (!point) return null;
            return (
              <div className="rounded-lg border border-line bg-surface px-3 py-2 text-foreground shadow-lg">
                <p className="font-extrabold tabular-nums">{formatPrice(point.price, locale)}</p>
                <p className="text-xs text-gray-600 dark:text-gray-300">{full.format(point.time)}</p>
              </div>
            );
          }}
        />
        <Area
          dataKey="price"
          type="linear"
          stroke="var(--accent)"
          strokeWidth={2}
          strokeLinejoin="round"
          fill="var(--accent)"
          fillOpacity={0.1}
          isAnimationActive={false}
          activeDot={{ r: 5, fill: "var(--accent)", stroke: "var(--surface)", strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
