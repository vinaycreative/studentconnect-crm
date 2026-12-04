export type FeeStatus = "Paid" | "Partial" | "Overdue"

export type Student = {
  id: string
  rollNo: string
  name: string
  guardianPhone: string
  course: string
  batch: string
  branch: string
  feeStatus: FeeStatus
}

const students: Student[] = [
  { id: "s1", rollNo: "BA-1001", name: "Aarav Sharma", guardianPhone: "98220 11223", course: "JEE", batch: "Morning A", branch: "Nashik", feeStatus: "Paid" },
  { id: "s2", rollNo: "BA-1002", name: "Diya Patel", guardianPhone: "98221 44556", course: "NEET", batch: "Evening B", branch: "Pune", feeStatus: "Partial" },
  { id: "s3", rollNo: "BA-1003", name: "Kabir Mehta", guardianPhone: "98223 77889", course: "JEE", batch: "Morning A", branch: "Nashik", feeStatus: "Overdue" },
  { id: "s4", rollNo: "BA-1004", name: "Ananya Iyer", guardianPhone: "98224 99001", course: "Foundation (Class 9–10)", batch: "Weekend Foundation", branch: "Nashik", feeStatus: "Paid" },
  { id: "s5", rollNo: "BA-1005", name: "Vihaan Gupta", guardianPhone: "98225 22334", course: "NEET", batch: "Morning C", branch: "Mumbai", feeStatus: "Paid" },
  { id: "s6", rollNo: "BA-1006", name: "Ishita Nair", guardianPhone: "98226 55667", course: "NEET", batch: "Evening B", branch: "Pune", feeStatus: "Partial" },
]

export async function getStudents(): Promise<Student[]> {
  return students
}
