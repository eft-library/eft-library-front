"use client";

import { useMemo, useState } from "react";
import { Temporal } from "@js-temporal/polyfill";
import { Activity, Gauge, Users, CircleCheck, CircleAlert } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { HorizontalAdBanner } from "@/components/shared/ad-banner";
import { getDashboardAnalysis } from "@/features/dashboard/api";
import type { DashboardAnalysisResponse } from "@/types/api/dashboard";

import styles from "./dashboard.module.css";

const panel = "min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-6";
const muted = "text-gray-600 dark:text-gray-300";
const dateInput =
  "h-10 w-full min-w-0 rounded-lg border border-line bg-surface px-2 text-sm hover:border-accent focus-visible:outline-accent dark:scheme-dark";
const format = (value: number) => value.toLocaleString("ko-KR");

function Summary({ dashboard }: { dashboard: DashboardAnalysisResponse }) {
  const active = dashboard.active_user.active_user;
  const total = dashboard.total_user.user_total_count;
  const ratio = total ? (active * 100) / total : 0;
  return (
    <aside className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-1">
      <section className={panel}>
        <h2 className="flex items-center gap-2 font-semibold">
          <Users size={17} className={muted} />
          사용자 활동
        </h2>
        <div className="mt-5 flex items-center justify-between gap-2">
          <div>
            <p className={`text-xs ${muted}`}>기간 내 활성 사용자</p>
            <p className="my-1 text-3xl font-bold tracking-tight">
              {format(active)}
              <span className="ml-1 text-sm">명</span>
            </p>
            <p className={`text-xs ${muted}`}>전체 {format(total)}명</p>
          </div>
          <div className="relative grid size-24 shrink-0 place-items-center">
            <svg
              aria-hidden
              className="absolute inset-0 -rotate-90"
              viewBox="0 0 100 100"
              fill="none"
              strokeWidth="9"
            >
              <circle cx="50" cy="50" r="44" stroke="var(--line)" />
              <circle
                key={ratio}
                cx="50"
                cy="50"
                r="44"
                pathLength="100"
                stroke="currentColor"
                className={`text-teal-600 dark:text-teal-400 ${styles.ring}`}
                strokeDasharray="100"
                strokeDashoffset={100 - ratio}
              />
            </svg>
            <strong>{total ? ratio.toFixed(1) + "%" : "—"}</strong>
          </div>
        </div>
      </section>
      <section className={panel}>
        <h2 className="mb-2 flex items-center gap-2 font-semibold">
          <Gauge size={17} className={muted} />
          평균 응답 시간
        </h2>
        <dl className="divide-y divide-line">
          {dashboard.response_time.map(({ service_name, avg_response_ms }) => (
            <div
              key={service_name}
              className="flex items-center justify-between py-2.5"
            >
              <dt className="text-sm font-medium">{service_name}</dt>
              <dd className="text-2xl font-semibold">
                {format(avg_response_ms)}{" "}
                <span className={`text-xs ${muted}`}>ms</span>
              </dd>
            </div>
          ))}
        </dl>
        {!dashboard.response_time.length && <p className={muted}>기록 없음</p>}
      </section>
    </aside>
  );
}

type TrafficData = DashboardAnalysisResponse["time_distribution"];

function groupHours(data: TrafficData) {
  const hours = new Map<string, number>();
  for (const { time, requests } of data) {
    const hour = time.slice(0, 13) + ":00";
    hours.set(hour, (hours.get(hour) ?? 0) + requests);
  }
  return Array.from(hours, ([time, requests]) => ({ time, requests }));
}

function Traffic({
  dashboard,
  hourly,
}: {
  dashboard: DashboardAnalysisResponse;
  hourly: TrafficData;
}) {
  const [detail, setDetail] = useState(false);
  const data = detail ? dashboard.time_distribution : hourly;
  const peak = data.reduce(
    (best, item) => (item.requests > best.requests ? item : best),
    data[0],
  );
  const singleDay =
    data.length && data[0].time.slice(0, 10) === data.at(-1)?.time.slice(0, 10);
  const ticks = data
    .filter(
      ({ time }, i) =>
        !i ||
        (singleDay
          ? time.endsWith(":00") && Number(time.slice(11, 13)) % 3 === 0
          : time.endsWith(" 00:00")),
    )
    .map((item) => item.time);
  return (
    <section
      className={`${panel} flex flex-col bg-linear-to-br from-accent/8 via-transparent to-transparent`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Activity size={18} className="text-orange-700 dark:text-accent" />총
          요청 수
        </h2>
        <div
          role="group"
          aria-label="요청 집계 단위"
          className="flex rounded-lg bg-surface-elevated p-1"
        >
          {["1시간", "15분"].map((label, i) => (
            <button
              key={label}
              aria-pressed={detail === Boolean(i)}
              onClick={() => setDetail(Boolean(i))}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold hover:text-foreground focus-visible:outline-accent aria-pressed:bg-surface aria-pressed:text-foreground aria-pressed:shadow-sm ${muted}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">
        {format(dashboard.total_request.current_requests)}
      </p>
      {peak && (
        <p className={`mt-3 mb-5 text-sm ${muted}`}>
          최다 요청 · {peak.time.slice(5).replace("-", "/")}{" "}
          <strong className="ml-1 text-orange-700 dark:text-accent">
            {format(peak.requests)}건
          </strong>
        </p>
      )}
      {data.length ? (
        <div
          key={String(detail) + data[0].time + data.at(-1)?.time}
          className={`h-52 grow sm:h-60 ${muted} ${styles.plot}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ right: 12, top: 8 }}>
              <defs>
                <linearGradient
                  id="dashboardRequests"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="var(--accent)"
                    stopOpacity={0.35}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--accent)"
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--line)"
                strokeDasharray="4 4"
              />
              <XAxis
                dataKey="time"
                axisLine={false}
                tickLine={false}
                tickMargin={10}
                ticks={ticks}
                minTickGap={14}
                interval="preserveStart"
                tick={{ fontSize: 11, fill: "currentColor" }}
                tickFormatter={(time: string) =>
                  singleDay
                    ? time.slice(11, 16)
                    : time.slice(5, 10).replace("-", "/")
                }
              />
              <YAxis
                width={46}
                axisLine={false}
                tickLine={false}
                tickFormatter={format}
                tick={{ fontSize: 11, fill: "currentColor" }}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: 12,
                  color: "var(--foreground)",
                }}
                itemStyle={{ color: "var(--foreground)" }}
                formatter={(value) => [format(Number(value)), "요청 수"]}
              />
              <Area
                dataKey="requests"
                stroke="var(--accent)"
                strokeWidth={2}
                fill="url(#dashboardRequests)"
                fillOpacity={1}
                dot={data.length === 1}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className={muted}>시간대별 요청 데이터가 없습니다.</p>
      )}
    </section>
  );
}

function Heatmap({ hourly }: { hourly: TrafficData }) {
  const [selection, setSelection] = useState<string>();
  if (!hourly.length) return null;
  const dates = [...new Set(hourly.map((item) => item.time.slice(0, 10)))];
  const values = new Map(hourly.map((item) => [item.time, item.requests]));
  const peak = hourly.reduce((best, item) =>
    item.requests > best.requests ? item : best,
  );
  const selected = selection && values.has(selection) ? selection : peak.time;
  const hours = Array.from({ length: 24 }, (_, i) =>
    String(i).padStart(2, "0"),
  );
  return (
    <section className={panel}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">시간대별 요청 밀도</h2>
        <p className={`text-sm ${muted}`}>
          {selection ? "선택" : "최다 요청"} ·{" "}
          {selected.slice(5).replace("-", "/")}{" "}
          <strong className="ml-1 text-foreground">
            {format(values.get(selected) ?? 0)}건
          </strong>
        </p>
      </div>
      <div className="max-h-72 overflow-auto scroll-pt-8 scroll-pl-14">
        <div className="grid min-w-[630px] grid-cols-[3rem_repeat(24,1fr)] gap-1 p-1 text-xs">
          <div className="sticky top-0 z-10 col-span-full grid grid-cols-subgrid bg-surface pb-1 text-center">
            <span className={muted}>KST</span>
            {hours.map((hour) => (
              <span key={hour} className={muted}>
                {hour}
              </span>
            ))}
          </div>
          {dates.map((date) => (
            <div
              key={date}
              className="col-span-full grid grid-cols-subgrid items-center"
            >
              <span className={`sticky left-0 z-10 bg-surface ${muted}`}>
                {date.slice(5).replace("-", "/")}
              </span>
              {hours.map((hour) => {
                const time = date + " " + hour + ":00";
                const value = values.get(time);
                return (
                  <button
                    key={hour}
                    disabled={value === undefined}
                    tabIndex={selected === time ? 0 : -1}
                    onKeyDown={(event) => {
                      const steps: Record<string, number> = {
                        ArrowLeft: -1,
                        ArrowRight: 1,
                        ArrowUp: -24,
                        ArrowDown: 24,
                      };
                      const step = steps[event.key];
                      if (!step) return;
                      event.preventDefault();
                      const buttons = event.currentTarget
                        .closest("section")
                        ?.querySelectorAll("button");
                      if (!buttons) return;
                      let target =
                        dates.indexOf(date) * 24 + Number(hour) + step;
                      while (buttons[target]?.disabled) target += step;
                      buttons[target]?.focus();
                    }}
                    aria-label={
                      time +
                      " " +
                      (value === undefined ? "기록 없음" : format(value) + "건")
                    }
                    onMouseEnter={() => setSelection(time)}
                    onClick={() => setSelection(time)}
                    onFocus={() => setSelection(time)}
                    className={`h-6 rounded-sm bg-surface-elevated focus-visible:outline-2 focus-visible:outline-foreground motion-safe:transition-transform enabled:hover:scale-110 ${selected === time ? "ring-2 ring-foreground" : ""}`}
                  >
                    {value !== undefined && (
                      <span
                        className="block size-full rounded-sm bg-orange-600 dark:bg-accent"
                        style={{
                          opacity: Math.max(
                            0.1,
                            Math.sqrt(value / peak.requests),
                          ),
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div
        className={`mt-3 flex items-center justify-end gap-1 text-xs ${muted}`}
      >
        적음{" "}
        {[0.1, 0.3, 0.5, 0.75, 1].map((opacity) => (
          <span
            key={opacity}
            className="h-3 w-5 rounded-sm bg-orange-600 dark:bg-accent"
            style={{ opacity }}
          />
        ))}{" "}
        많음
      </div>
    </section>
  );
}

const methods: Record<string, string> = {
  GET: "bg-sky-500/10 text-sky-800 dark:text-sky-300",
  POST: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  OPTIONS: "bg-violet-500/10 text-violet-800 dark:text-violet-300",
};

function Endpoints({ data }: { data: DashboardAnalysisResponse["endpoint"] }) {
  const maximum = Math.max(1, ...data.map((item) => item.request_count));
  const total = data.reduce((sum, item) => sum + item.request_count, 0);
  return (
    <section className={panel}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">요청 상위 10개 엔드포인트</h2>
        <span className={`text-sm ${muted}`}>합계 {format(total)}건</span>
      </div>
      <ol className="divide-y divide-line">
        {data.map(({ request_type, url, request_count }) => (
          <li
            key={request_type + url}
            className="grid grid-cols-[4rem_1fr_auto] items-center gap-x-3 gap-y-1.5 py-3 text-sm"
          >
            <span
              className={`rounded px-1 py-1 text-center font-mono text-xs font-bold ${methods[request_type] ?? "bg-surface-elevated"}`}
            >
              {request_type}
            </span>
            <code className="col-span-3 row-start-2 break-all text-xs sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:text-sm">
              {url}
            </code>
            <strong className="col-start-3 row-start-1">
              {format(request_count)}
            </strong>
            <div className="col-span-3 h-1 overflow-hidden rounded-full bg-surface-elevated sm:col-span-2 sm:col-start-2">
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: (request_count / maximum) * 100 + "%" }}
              />
            </div>
          </li>
        ))}
      </ol>
      {!data.length && (
        <p className={muted}>엔드포인트 집계 데이터가 없습니다.</p>
      )}
    </section>
  );
}

function Services({
  data,
}: {
  data: DashboardAnalysisResponse["health_check"];
}) {
  return (
    <section className={panel}>
      <h2 className="mb-4 text-lg font-bold">서비스 상태</h2>
      <ul className="divide-y divide-line">
        {data
          .toSorted((a, b) => b.fail_percentage - a.fail_percentage)
          .map((item) => (
            <li key={item.service_name} className="space-y-2 py-3">
              <div className="flex justify-between gap-2 text-sm font-semibold">
                <span className="flex items-center gap-2">
                  {item.fail_count ? (
                    <CircleAlert
                      size={16}
                      className="text-rose-600 dark:text-rose-300"
                    />
                  ) : (
                    <CircleCheck
                      size={16}
                      className="text-emerald-700 dark:text-emerald-400"
                    />
                  )}
                  {item.service_name}
                </span>
                <span
                  className={
                    item.fail_count
                      ? "text-rose-700 dark:text-rose-300"
                      : "text-emerald-700 dark:text-emerald-300"
                  }
                >
                  {format(item.ok_percentage)}%
                </span>
              </div>
              <p className={`text-xs ${muted}`}>
                총 {format(item.total)}회 · 성공 {format(item.ok_count)} · 실패{" "}
                {format(item.fail_count)} ({format(item.fail_percentage)}%)
              </p>
            </li>
          ))}
      </ul>
      {!data.length && <p className={muted}>헬스 체크 데이터가 없습니다.</p>}
    </section>
  );
}
export function DashboardPage({
  accessToken,
  initialDashboard,
  initialStartDate,
  initialEndDate,
}: {
  accessToken: string;
  initialDashboard: DashboardAnalysisResponse;
  initialStartDate: string;
  initialEndDate: string;
}) {
  const [report, setReport] = useState({
    dashboard: initialDashboard,
    startDate: initialStartDate,
    endDate: initialEndDate,
  });
  const { dashboard } = report;
  const hourly = useMemo(
    () => groupHours(dashboard.time_distribution),
    [dashboard.time_distribution],
  );
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const maxDate = useMemo(() => {
    return Temporal.Now.plainDateISO("Asia/Seoul").toString();
  }, []);

  const handleLoad = async () => {
    if (!startDate || !endDate || startDate > endDate || endDate > maxDate) {
      setNotice("조회 기간을 확인해 주세요.");
      return;
    }

    if (Temporal.PlainDate.from(startDate).until(Temporal.PlainDate.from(endDate)).days >= 31) {
      setNotice("조회 기간은 최대 31일까지 설정할 수 있습니다.");
      return;
    }

    setIsLoading(true);
    setNotice("");

    try {
      const nextDashboard = await getDashboardAnalysis({ startDate, endDate, accessToken });
      setReport({ dashboard: nextDashboard, startDate, endDate });
    } catch {
      setNotice("대시보드 데이터를 불러오지 못했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-4 px-4 py-6 text-foreground tabular-nums sm:px-6 lg:px-8">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            서비스 대시보드
          </h1>
          <p className={`mt-1 text-sm ${muted}`}>
            {report.startDate} – {report.endDate} · KST
          </p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleLoad();
          }}
          className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1fr_auto]"
        >
          <label className={`min-w-0 space-y-1 text-xs ${muted}`}>
            시작일
            <input
              type="date"
              required
              value={startDate}
              max={endDate || maxDate}
              onChange={(event) => setStartDate(event.target.value)}
              className={dateInput}
            />
          </label>
          <label className={`min-w-0 space-y-1 text-xs ${muted}`}>
            종료일
            <input
              type="date"
              required
              value={endDate}
              min={startDate}
              max={maxDate}
              onChange={(event) => setEndDate(event.target.value)}
              className={dateInput}
            />
          </label>
          <button
            disabled={isLoading}
            className="col-span-2 h-10 rounded-lg bg-accent px-5 text-sm font-bold text-gray-950 transition hover:bg-accent-warm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:brightness-95 disabled:cursor-wait disabled:bg-surface-elevated disabled:text-foreground sm:col-span-1"
          >
            {isLoading ? "조회 중" : "조회"}
          </button>
        </form>
      </header>
      {notice && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          {notice}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2.2fr)_minmax(300px,1fr)]">
        <Traffic dashboard={dashboard} hourly={hourly} />
        <Summary dashboard={dashboard} />
      </div>
      <Heatmap key={report.startDate + report.endDate} hourly={hourly} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Endpoints data={dashboard.endpoint} />
        <Services data={dashboard.health_check} />
      </div>
      <HorizontalAdBanner className="mt-8!" />
    </main>
  );
}
