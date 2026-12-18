import { HolidayManagementView } from "@/features/holidays"

export const metadata = { title: "Holidays" }
export const instant = false

export default function HolidaysPage() {
  return <HolidayManagementView />
}
