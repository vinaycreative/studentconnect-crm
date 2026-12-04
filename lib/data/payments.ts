export type PaymentMode = "UPI" | "Cash" | "Card" | "Bank transfer"

export type Payment = {
  id: string
  receiptNo: string
  student: string
  course: string
  amount: number
  mode: PaymentMode
  date: string // ISO date
  status: "Paid" | "Pending"
}

export type FeeSummary = {
  collected: number
  outstanding: number
  overdueStudents: number
}

const payments: Payment[] = [
  { id: "p1", receiptNo: "RC-2041", student: "Aarav Sharma", course: "JEE", amount: 30000, mode: "UPI", date: "2026-12-04", status: "Paid" },
  { id: "p2", receiptNo: "RC-2040", student: "Diya Patel", course: "NEET", amount: 20000, mode: "Cash", date: "2026-12-03", status: "Paid" },
  { id: "p3", receiptNo: "RC-2039", student: "Vihaan Gupta", course: "NEET", amount: 27500, mode: "Bank transfer", date: "2026-12-02", status: "Paid" },
  { id: "p4", receiptNo: "RC-2038", student: "Ishita Nair", course: "NEET", amount: 15000, mode: "Card", date: "2026-12-01", status: "Pending" },
  { id: "p5", receiptNo: "RC-2037", student: "Ananya Iyer", course: "Foundation (Class 9–10)", amount: 45000, mode: "UPI", date: "2026-11-29", status: "Paid" },
]

export async function getPayments(): Promise<Payment[]> {
  return payments
}

export async function getFeeSummary(): Promise<FeeSummary> {
  return { collected: 1250000, outstanding: 340000, overdueStudents: 14 }
}
