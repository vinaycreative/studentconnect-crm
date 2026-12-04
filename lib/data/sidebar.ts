// Counts shown next to sidebar links. Built from the same getters the
// pages use, so the numbers always match what the page shows.

import { getEnquiries } from "./enquiries"
import { getStudents } from "./students"

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

export type NavBadge = {
  count: number
  /** "brand" for things to act on, "alert" for things that are late. */
  tone: "brand" | "alert"
  /** Read by screen readers, e.g. "2 new enquiries". */
  label: string
}

/** Badges keyed by the link's href. Links with nothing to show are left out. */
export async function getNavBadges(): Promise<Record<string, NavBadge>> {
  const [enquiries, students] = await Promise.all([getEnquiries(), getStudents()])

  const newEnquiries = enquiries.filter((e) => e.status === "New").length
  const overdueFees = students.filter((s) => s.feeStatus === "Overdue").length

  const badges: Record<string, NavBadge> = {}
  if (newEnquiries > 0) {
    badges["/enquiries"] = { count: newEnquiries, tone: "brand", label: plural(newEnquiries, "new enquiry", "new enquiries") }
  }
  if (overdueFees > 0) {
    badges["/fees"] = { count: overdueFees, tone: "alert", label: plural(overdueFees, "student with overdue fees", "students with overdue fees") }
  }
  return badges
}
