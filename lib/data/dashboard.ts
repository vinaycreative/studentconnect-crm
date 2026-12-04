import type { Trend } from "@/lib/trend"

export type DashboardTrends = {
  students: Trend
  fees: Trend
  enquiries: Trend
  attendance: Trend
}

// Mock month-on-month trends. Real values will come from historical records.
export async function getDashboardTrends(): Promise<DashboardTrends> {
  return {
    students: { percent: 20, series: [2, 3, 3, 4, 4, 5, 5, 6], label: "vs last month" },
    fees: { percent: 8.4, series: [7.1, 8.2, 7.9, 9.4, 10.1, 9.8, 11.4, 12.5], label: "vs last month" },
    enquiries: { percent: -16.7, series: [7, 6, 8, 6, 7, 5, 6, 5], label: "vs last month" },
    attendance: { percent: 2.1, series: [89, 90, 88, 91, 92, 91, 93, 94], label: "vs last month" },
  }
}
