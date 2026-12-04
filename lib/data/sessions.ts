export type AcademicSession = {
  id: string
  name: string
  startDate: string // ISO date
  endDate: string // ISO date
  batches: number
  status: "Active" | "Upcoming" | "Completed"
}

const sessions: AcademicSession[] = [
  { id: "as1", name: "2026–27", startDate: "2026-04-01", endDate: "2027-03-31", batches: 12, status: "Active" },
  { id: "as2", name: "2027–28", startDate: "2027-04-01", endDate: "2028-03-31", batches: 0, status: "Upcoming" },
  { id: "as3", name: "2025–26", startDate: "2025-04-01", endDate: "2026-03-31", batches: 10, status: "Completed" },
]

export async function getSessions(): Promise<AcademicSession[]> {
  return sessions
}
