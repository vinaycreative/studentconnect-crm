import {
  AlertTriangleIcon,
  AwardIcon,
  BellIcon,
  BookOpenCheckIcon,
  CalendarClockIcon,
  CalendarDaysIcon,
  ClipboardCheckIcon,
  ClipboardListIcon,
  CrownIcon,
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
  const type = notification.notification_type
  if (
    type === "communication.credits_low" ||
    type === "communication.credits_depleted" ||
    type === "communication.manual_credit_adjusted" ||
    type === "communication.provider_config_status_changed" ||
    type === "communication.delivery_terminal_failure"
  ) {
    return {
      icon: AlertTriangleIcon,
      tile: "bg-destructive/10 text-destructive",
      categoryLabel: "Operational",
    }
  }
  if (type.startsWith("subscription.")) {
    return {
      icon: CrownIcon,
      tile: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
      categoryLabel: "Subscription",
    }
  }
  if (type.includes("reminder") || type.includes("follow_up_due")) {
    return {
      icon: CalendarClockIcon,
      tile: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
      categoryLabel: "Reminder",
    }
  }

  const resourceType = getNotificationResourceType(notification.action_data)
  switch (resourceType) {
    case "platform_subscription":
      return {
        icon: CrownIcon,
        tile: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        categoryLabel: "Subscription",
      }
    case "communication_credit_ledger":
    case "communication_provider_config":
      return {
        icon: AlertTriangleIcon,
        tile: "bg-destructive/10 text-destructive",
        categoryLabel: "Operational",
      }
    case "institute_member_invitation":
      return {
        icon: UserCheckIcon,
        tile: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
        categoryLabel: "Invitation",
      }
    case "enquiry":
    case "student_enquiry":
    case "student_enquiry_followup":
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
    case "academic_exam_reward":
      return {
        icon: AwardIcon,
        tile: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        categoryLabel: "Achievement",
      }
    case "fee_agreement":
    case "fee_installment":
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
