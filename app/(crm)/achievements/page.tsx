import { StudentAchievementsWorkspace } from "@/features/achievements/components/student-achievements-workspace"

export const metadata = { title: "Academic Achievements" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default function AchievementsPage() {
  return <StudentAchievementsWorkspace />
}
