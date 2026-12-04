export type Professor = {
  id: string
  name: string
  subjects: string[]
  branch: string
  phone: string
  batches: number
  status: "Active" | "On leave"
}

const professors: Professor[] = [
  { id: "t1", name: "Dr. Meera Kulkarni", subjects: ["Physics"], branch: "Nashik", phone: "98900 11111", batches: 3, status: "Active" },
  { id: "t2", name: "Prof. Arjun Patil", subjects: ["Chemistry"], branch: "Pune", phone: "98900 22222", batches: 4, status: "Active" },
  { id: "t3", name: "Prof. Sneha Joshi", subjects: ["Mathematics", "Science"], branch: "Nashik", phone: "98900 33333", batches: 2, status: "Active" },
  { id: "t4", name: "Prof. Rahul Deshmukh", subjects: ["Mathematics"], branch: "Mumbai", phone: "98900 44444", batches: 2, status: "On leave" },
  { id: "t5", name: "Dr. Kavita Rao", subjects: ["Biology"], branch: "Mumbai", phone: "98900 55555", batches: 3, status: "Active" },
]

export async function getProfessors(): Promise<Professor[]> {
  return professors
}
