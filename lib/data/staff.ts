// Roles come from the product doc: Owner, Administrator, Accountant, Teacher, Employee.
export type StaffRole = "Owner" | "Administrator" | "Accountant" | "Teacher" | "Employee"

export type StaffMember = {
  id: string
  name: string
  email: string
  role: StaffRole
  branch: string
  status: "Active" | "Inactive"
}

const staff: StaffMember[] = [
  { id: "u1", name: "Institute Owner", email: "owner@brightacademy.in", role: "Owner", branch: "All branches", status: "Active" },
  { id: "u2", name: "Priya Desai", email: "priya@brightacademy.in", role: "Administrator", branch: "Nashik", status: "Active" },
  { id: "u3", name: "Manoj Pawar", email: "manoj@brightacademy.in", role: "Accountant", branch: "Pune", status: "Active" },
  { id: "u4", name: "Sunita More", email: "sunita@brightacademy.in", role: "Employee", branch: "Mumbai", status: "Active" },
  { id: "u5", name: "Kiran Shinde", email: "kiran@brightacademy.in", role: "Employee", branch: "Nashik", status: "Inactive" },
]

export async function getStaff(): Promise<StaffMember[]> {
  return staff
}
