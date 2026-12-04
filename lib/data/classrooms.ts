export type Classroom = {
  id: string
  name: string
  branch: string
  capacity: number
  facilities: string
  status: "Available" | "In use" | "Maintenance"
}

const classrooms: Classroom[] = [
  { id: "r1", name: "Room 101", branch: "Nashik", capacity: 50, facilities: "Projector, AC", status: "In use" },
  { id: "r2", name: "Room 102", branch: "Nashik", capacity: 40, facilities: "Smart board", status: "Available" },
  { id: "r3", name: "Hall A", branch: "Pune", capacity: 80, facilities: "Projector, AC, Mic", status: "In use" },
  { id: "r4", name: "Room 201", branch: "Pune", capacity: 35, facilities: "Whiteboard", status: "Maintenance" },
  { id: "r5", name: "Lab 1", branch: "Mumbai", capacity: 30, facilities: "Computers", status: "Available" },
]

export async function getClassrooms(): Promise<Classroom[]> {
  return classrooms
}
