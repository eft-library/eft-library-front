import { DashboardAccess } from "@/features/dashboard/components/dashboard-access";
import { Temporal } from "@js-temporal/polyfill";
import { connection } from "next/server";

export async function DashboardRoute() {
  await connection();

  const today = Temporal.Now.plainDateISO("Asia/Seoul");
  const startDate = today.subtract({ days: 6 }).toString();
  const endDate = today.toString();

  return <DashboardAccess startDate={startDate} endDate={endDate} />;
}
