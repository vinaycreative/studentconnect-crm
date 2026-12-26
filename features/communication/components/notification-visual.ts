import {
  BellIcon,
  BookOpenCheckIcon,
  CalendarDaysIcon,
  ClipboardCheckIcon,
  ClipboardListIcon,
  GlobeIcon,
  GraduationCapIcon,
  MegaphoneIcon,
  MessageSquareTextIcon,
  SendIcon,
  UserCheckIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react"

import { getNotificationResourceType } from "../notifications.utils"
import type { CrmNotification } from "../notifications.types"

export function getNotificationVisual(notification: CrmNotification): {
  icon: LucideIcon
  tile: string
  categoryLabel: string | null
} {
  const resourceType = getNotificationResourceType(notification.action_data)
  switch (resourceType) {
    case "institute_member_invitation":
      return {
        icon: UserCheckIcon,
        tile: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
        categoryLabel: "Invitation",
      }
    case "enquiry":
    case "student_enquiry":
      return {
        icon: MessageSquareTextIcon,
        tile: "bg-brand/15 text-brand",
        categoryLabel: "Enquiry",
      }
    case "student":
      return {
        icon: GraduationCapIcon,
        tile: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        categoryLabel: "Student",
      }
    case "student_enrollment":
      return {
        icon: GraduationCapIcon,
        tile: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        categoryLabel: "Admission",
      }
    case "student_batch_assignment":
      return {
        icon: GraduationCapIcon,
        tile: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        categoryLabel: "Batch",
      }
    case "student_achievement":
      return {
        icon: GraduationCapIcon,
        tile: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        categoryLabel: "Achievement",
      }
    case "fee_agreement":
      return {
        icon: WalletIcon,
        tile: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        categoryLabel: "Fees",
      }
    case "communication_credit_purchase":
      return {
        icon: WalletIcon,
        tile: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        categoryLabel: "Credits",
      }
    case "academic_exam":
    case "academic_exam_result":
      return {
        icon: ClipboardListIcon,
        tile: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
        categoryLabel: "Examination",
      }
    case "academic_assignment":
      return {
        icon: ClipboardCheckIcon,
        tile: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
        categoryLabel: "Assignment",
      }
    case "academic_material":
      return {
        icon: BookOpenCheckIcon,
        tile: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
        categoryLabel: "Material",
      }
    case "academic_lecture":
      return {
        icon: CalendarDaysIcon,
        tile: "bg-muted text-muted-foreground",
        categoryLabel: "Lecture",
      }
    case "academic_holiday":
      return {
        icon: CalendarDaysIcon,
        tile: "bg-muted text-muted-foreground",
        categoryLabel: "Holiday",
      }
    case "institute_website":
      return {
        icon: GlobeIcon,
        tile: "bg-brand/15 text-brand",
        categoryLabel: "Website",
      }
    case "announcement":
      return {
        icon: MegaphoneIcon,
        tile: "bg-brand/15 text-brand",
        categoryLabel: "Announcement",
      }
    case "communication_request":
      return {
        icon: SendIcon,
        tile: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
        categoryLabel: "Message",
      }
    default:
      return {
        icon: BellIcon,
        tile: "bg-muted text-muted-foreground",
        categoryLabel: null,
      }
  }
}
