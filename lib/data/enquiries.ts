export type EnquiryStatus = "New" | "Contacted" | "Converted" | "Lost"

export type Enquiry = {
  id: string
  name: string
  phone: string
  course: string
  source: string
  date: string // ISO date
  status: EnquiryStatus
}

const enquiries: Enquiry[] = [
  { id: "e1", name: "Rohan Verma", phone: "99870 12345", course: "JEE", source: "Website", date: "2026-12-04", status: "New" },
  { id: "e2", name: "Sara Khan", phone: "99871 23456", course: "NEET", source: "Walk-in", date: "2026-12-03", status: "Contacted" },
  { id: "e3", name: "Aditya Rao", phone: "99872 34567", course: "MHT-CET", source: "Referral", date: "2026-12-02", status: "Converted" },
  { id: "e4", name: "Neha Singh", phone: "99873 45678", course: "Foundation (Class 9–10)", source: "Website", date: "2026-12-01", status: "New" },
  { id: "e5", name: "Yash Jadhav", phone: "99874 56789", course: "JEE", source: "Instagram", date: "2026-11-28", status: "Lost" },
]

export async function getEnquiries(): Promise<Enquiry[]> {
  return enquiries
}
