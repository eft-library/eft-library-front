"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";

import { getDashboardAnalysis } from "@/features/dashboard/api";
import { DashboardPage } from "@/features/dashboard/components/dashboard-page";
import type { DashboardAnalysisResponse } from "@/types/api/dashboard";

interface DashboardAccessProps {
  startDate: string;
  endDate: string;
}

/** The server checks the role again; this only decides what to show. */
export function DashboardAccess({ startDate, endDate }: DashboardAccessProps) {
  const { data: session, status } = useSession();
  const [dashboard, setDashboard] = useState<DashboardAnalysisResponse | null>(null);
  const [hasError, setHasError] = useState(false);
  const isAdmin = session?.userInfo?.is_admin === true;
  const accessToken = isAdmin ? session?.accessToken : undefined;

  useEffect(() => {
    if (!accessToken || dashboard) {
      return;
    }

    let ignore = false;
    getDashboardAnalysis({ startDate, endDate, accessToken })
      .then((nextDashboard) => {
        if (!ignore) {
          setDashboard(nextDashboard);
          setHasError(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setHasError(true);
        }
      });

    return () => {
      ignore = true;
    };
  }, [accessToken, dashboard, endDate, startDate]);

  if (dashboard && accessToken) {
    return (
      <DashboardPage
        accessToken={accessToken}
        initialDashboard={dashboard}
        initialStartDate={startDate}
        initialEndDate={endDate}
      />
    );
  }

  const message =
    status !== "loading" && !accessToken
      ? "관리자만 볼 수 있는 페이지입니다."
      : hasError
        ? "대시보드 데이터를 불러오지 못했습니다."
        : "불러오는 중입니다.";

  return (
    <main className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-gray-500 dark:text-gray-400">
      {message}
    </main>
  );
}
