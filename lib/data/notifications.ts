// Things that need someone's attention, shown under the header's bell.
// Built from the same getters the pages use.

import { getEnquiries } from "./enquiries"
import { getStudents } from "./students"

export type Notification = {
  id: string
  kind: "enquiry" | "overdue"
  title: string
  description: string
  href: string
}

export async function getNotifications(): Promise<Notification[]> {
  const [enquiries, students] = await Promise.all([getEnquiries(), getStudents()])

  const newEnquiries: Notification[] = enquiries
    .filter((e) => e.status === "New")
    .map((e) => ({
      id: `enquiry-${e.id}`,
      kind: "enquiry",
      title: `New enquiry from ${e.name}`,
      description: `${e.course} · via ${e.source}`,
      href: "/enquiries",
    }))

  const overdueFees: Notification[] = students
    .filter((s) => s.feeStatus === "Overdue")
    .map((s) => ({
      id: `overdue-${s.id}`,
      kind: "overdue",
      title: `Fees overdue for ${s.name}`,
      description: `${s.rollNo} · ${s.batch}`,
      href: "/fees",
    }))

  // Late payments first: they are the more urgent of the two.
  return [...overdueFees, ...newEnquiries]
}
