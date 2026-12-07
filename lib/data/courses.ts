export type Course = {
  id: string
  name: string
  stream: string
  duration: string
  subjects: string[]
  fee: number
  status: "Active" | "Inactive"
}

const courses: Course[] = [
  { id: "c1", name: "JEE", stream: "Engineering", duration: "2 years", subjects: ["Physics", "Chemistry", "Mathematics"], fee: 120000, status: "Active" },
  { id: "c2", name: "NEET", stream: "Medical", duration: "2 years", subjects: ["Physics", "Chemistry", "Biology"], fee: 110000, status: "Active" },
  { id: "c3", name: "MHT-CET", stream: "Engineering", duration: "1 year", subjects: ["Physics", "Chemistry", "Mathematics"], fee: 60000, status: "Active" },
  { id: "c4", name: "Foundation (Class 9–10)", stream: "School", duration: "1 year", subjects: ["Science", "Mathematics", "English"], fee: 45000, status: "Active" },
  { id: "c5", name: "Class 11 Science", stream: "School", duration: "1 year", subjects: ["Physics", "Chemistry", "Mathematics", "Biology"], fee: 55000, status: "Active" },
  { id: "c6", name: "Class 12 Science", stream: "School", duration: "1 year", subjects: ["Physics", "Chemistry", "Mathematics", "Biology"], fee: 55000, status: "Active" },
  { id: "c7", name: "Olympiad Prep", stream: "Competitive", duration: "6 months", subjects: ["Mathematics", "Science"], fee: 25000, status: "Active" },
  { id: "c8", name: "Spoken English", stream: "Skills", duration: "3 months", subjects: ["English"], fee: 12000, status: "Inactive" },
]

export async function getCourses(): Promise<Course[]> {
  return courses
}
