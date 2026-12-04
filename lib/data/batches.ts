export type BatchStatus = "Active" | "Upcoming" | "Completed"

export type Batch = {
  id: string
  name: string
  course: string
  branch: string
  professor: string
  timing: string
  students: number
  status: BatchStatus
}

const batches: Batch[] = [
  { id: "b1", name: "Morning A", course: "JEE", branch: "Nashik", professor: "Dr. Meera Kulkarni", timing: "7:00 – 9:00 AM", students: 42, status: "Active" },
  { id: "b2", name: "Evening B", course: "NEET", branch: "Pune", professor: "Prof. Arjun Patil", timing: "5:00 – 7:00 PM", students: 38, status: "Active" },
  { id: "b3", name: "Weekend Foundation", course: "Foundation (Class 9–10)", branch: "Nashik", professor: "Prof. Sneha Joshi", timing: "Sat–Sun, 10:00 AM", students: 25, status: "Active" },
  { id: "b4", name: "Crash Course", course: "MHT-CET", branch: "Mumbai", professor: "Prof. Rahul Deshmukh", timing: "2:00 – 5:00 PM", students: 30, status: "Upcoming" },
  { id: "b5", name: "Morning C", course: "NEET", branch: "Mumbai", professor: "Dr. Kavita Rao", timing: "8:00 – 10:00 AM", students: 35, status: "Active" },
  { id: "b6", name: "Droppers 2025", course: "JEE", branch: "Pune", professor: "Prof. Arjun Patil", timing: "9:00 AM – 1:00 PM", students: 28, status: "Completed" },
]

export async function getBatches(): Promise<Batch[]> {
  return batches
}
