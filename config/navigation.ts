import {
  BookOpenIcon,
  AwardIcon,
  BriefcaseIcon,
  CalendarDaysIcon,
  CalendarRangeIcon,
  CalendarOffIcon,
  BookOpenCheckIcon,
  ClipboardCheckIcon,
  CreditCardIcon,
  ClipboardPenLineIcon,
  DoorOpenIcon,
  FileTextIcon,
  GraduationCapIcon,
  GlobeIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  ClipboardListIcon,
  ChartNoAxesColumnIncreasingIcon,
  LibraryIcon,
  MailIcon,
  MapPinIcon,
  MegaphoneIcon,
  MessageSquareTextIcon,
  PaletteIcon,
  ScanBarcodeIcon,
  SendIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UserRoundIcon,
  UserCheckIcon,
  UsersIcon,
  WalletIcon,
  WorkflowIcon,
  type LucideIcon,
} from "lucide-react"

import {
  COMMUNICATION_ROUTES,
  COMMUNICATION_SETTINGS_ACCESS_PERMISSIONS,
  COMMUNICATION_USAGE_ACCESS_PERMISSIONS,
} from "@/features/communication/constants"
import type { AccessRequirement } from "@/features/institutes/authorization"

export type NavItem = {
  title: string
  href: string
  icon: LucideIcon
  exact?: boolean
  access?: AccessRequirement
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

// Single source of truth for the sidebar, header breadcrumb, and route authorization.
export const navGroups: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon },
    ],
  },
  {
    label: "Students",
    items: [
      {
        title: "Enquiries",
        href: "/enquiries",
        icon: MessageSquareTextIcon,
        access: {
          anyPermissions: ["student.enquiries.read", "student.enquiries.manage"],
        },
      },
      {
        title: "Admissions",
        href: "/admissions",
        icon: ClipboardPenLineIcon,
        access: {
          anyPermissions: ["student.enrollments.read", "student.enrollments.manage"],
        },
      },
      {
        title: "Students",
        href: "/students",
        icon: GraduationCapIcon,
        access: {
          anyPermissions: ["student.profiles.read", "student.profiles.manage"],
        },
      },
      {
        title: "ID Cards",
        href: "/id-cards",
        icon: CreditCardIcon,
        access: {
          anyPermissions: ["student.profiles.read", "student.profiles.manage"],
        },
      },
    ],
  },
  {
    label: "Attendance",
    items: [
      {
        title: "Daily Attendance",
        href: "/attendance/daily",
        icon: CalendarRangeIcon,
        access: { anyPermissions: ["academic.attendance.read", "academic.attendance.manage", "academic.attendance.correct"] },
      },
      {
        title: "Lecture Attendance",
        href: "/attendance/lectures",
        icon: ClipboardCheckIcon,
        access: { anyPermissions: ["academic.attendance.read", "academic.attendance.manage", "academic.attendance.correct"] },
      },
      {
        title: "Reception History",
        href: "/attendance/history",
        icon: DoorOpenIcon,
        access: { anyPermissions: ["institute.attendance.read", "institute.attendance.manage", "institute.attendance.correct"] },
      },
      {
        title: "Reception Scanner",
        href: "/attendance",
        icon: ScanBarcodeIcon,
        exact: true,
        access: { anyPermissions: ["institute.attendance.read", "institute.attendance.manage", "institute.attendance.correct"] },
      },
    ],
  },
  {
    label: "Academics",
    items: [
      {
        title: "Courses",
        href: "/courses",
        icon: BookOpenIcon,
        access: {
          anyPermissions: [
            "academic.courses.read",
            "academic.courses.manage",
          ],
        },
      },
      {
        title: "Subjects",
        href: "/subjects",
        icon: LibraryIcon,
        access: {
          anyPermissions: [
            "academic.subjects.read",
            "academic.subjects.manage",
          ],
        },
      },
      {
        title: "Batches",
        href: "/batches",
        icon: UsersIcon,
        access: {
          anyPermissions: ["academic.batches.read", "academic.batches.manage"],
        },
      },
      {
        title: "Professor Assignments",
        href: "/professor-assignments",
        icon: UserRoundIcon,
        access: {
          anyPermissions: [
            "academic.professor_assignments.read",
            "academic.professor_assignments.manage",
          ],
        },
      },
      {
        title: "Sessions",
        href: "/sessions",
        icon: CalendarRangeIcon,
        access: {
          anyPermissions: ["academic.sessions.read", "academic.sessions.manage"],
        },
      },
      {
        title: "Classrooms",
        href: "/classrooms",
        icon: DoorOpenIcon,
        access: {
          anyPermissions: [
            "academic.classrooms.read",
            "academic.classrooms.manage",
          ],
        },
      },
      {
        title: "Academic Performance",
        href: "/performance",
        icon: ChartNoAxesColumnIncreasingIcon,
        access: {
          anyPermissions: [
            "academic.attendance.read",
            "academic.attendance.manage",
            "academic.assignments.read",
            "academic.assignments.manage",
            "academic.exams.read",
            "academic.exams.manage",
            "academic.courses.read",
            "academic.batches.read",
          ],
        },
      },
    ],
  },
  {
    label: "Teaching & Learning",
    items: [
      {
        title: "Timetables",
        href: "/timetables",
        icon: CalendarDaysIcon,
        access: {
          anyPermissions: ["academic.timetables.read", "academic.timetables.manage"],
        },
      },
      {
        title: "Lectures",
        href: "/lectures",
        icon: CalendarDaysIcon,
        access: {
          anyPermissions: ["academic.lectures.read", "academic.lectures.manage"],
        },
      },
      {
        title: "Assignments",
        href: "/assignments",
        icon: ClipboardCheckIcon,
        access: {
          anyPermissions: ["academic.assignments.read", "academic.assignments.manage"],
        },
      },
      {
        title: "Materials",
        href: "/materials",
        icon: BookOpenCheckIcon,
        access: {
          anyPermissions: ["academic.materials.read", "academic.materials.manage"],
        },
      },
      {
        title: "Holidays",
        href: "/holidays",
        icon: CalendarOffIcon,
        access: {
          anyPermissions: ["academic.timetables.read", "academic.timetables.manage"],
        },
      },
    ],
  },
  {
    label: "Examinations",
    items: [
      {
        title: "All examinations",
        href: "/examinations",
        icon: ClipboardListIcon,
        access: {
          anyPermissions: ["academic.exams.read", "academic.exams.manage"],
        },
      },
      {
        title: "Question bank",
        href: "/examinations/questions",
        icon: LibraryIcon,
        access: { anyPermissions: ["academic.exams.manage"] },
      },
      {
        title: "Student achievements",
        href: "/achievements",
        icon: AwardIcon,
        access: { anyPermissions: ["academic.achievements.read"] },
      },
    ],
  },
  {
    label: "Finance",
    items: [
      {
        title: "Fees & Finance",
        href: "/fees",
        icon: WalletIcon,
        access: {
          anyPermissions: ["student.fees.read", "student.fees.manage"],
        },
      },
    ],
  },
  {
    label: "Communication",
    items: [
      {
        title: COMMUNICATION_ROUTES.overview.title,
        href: COMMUNICATION_ROUTES.overview.href,
        icon: MailIcon,
        exact: true,
        access: { anyPermissions: COMMUNICATION_ROUTES.overview.anyPermissions },
      },
      {
        title: COMMUNICATION_ROUTES.messages.title,
        href: COMMUNICATION_ROUTES.messages.href,
        icon: SendIcon,
        access: { anyPermissions: COMMUNICATION_ROUTES.messages.anyPermissions },
      },
      {
        title: COMMUNICATION_ROUTES.announcements.title,
        href: COMMUNICATION_ROUTES.announcements.href,
        icon: MegaphoneIcon,
        access: {
          anyPermissions: COMMUNICATION_ROUTES.announcements.anyPermissions,
        },
      },
      {
        title: COMMUNICATION_ROUTES.automations.title,
        href: COMMUNICATION_ROUTES.automations.href,
        icon: WorkflowIcon,
        access: {
          anyPermissions: COMMUNICATION_ROUTES.automations.anyPermissions,
        },
      },
      {
        title: COMMUNICATION_ROUTES.templates.title,
        href: COMMUNICATION_ROUTES.templates.href,
        icon: FileTextIcon,
        access: {
          anyPermissions: COMMUNICATION_ROUTES.templates.anyPermissions,
        },
      },
      {
        title: COMMUNICATION_ROUTES.deliveries.title,
        href: COMMUNICATION_ROUTES.deliveries.href,
        icon: HistoryIcon,
        access: {
          anyPermissions: COMMUNICATION_ROUTES.deliveries.anyPermissions,
        },
      },
    ],
  },
  {
    label: "Website",
    items: [
      {
        title: "Website",
        href: "/website",
        icon: GlobeIcon,
        exact: true,
        access: { anyPermissions: ["website.read"] },
      },
      {
        title: "Website Editor",
        href: "/website/editor",
        icon: PaletteIcon,
        access: { anyPermissions: ["website.read"] },
      },
      {
        title: "Public Content",
        href: "/website/content",
        icon: BookOpenIcon,
        access: { anyPermissions: ["website.content.read"] },
      },
      {
        title: "Website Settings",
        href: "/website/settings",
        icon: SettingsIcon,
        access: { anyPermissions: ["website.read"] },
      },
      {
        title: "Domains",
        href: "/website/domains",
        icon: GlobeIcon,
        access: { anyPermissions: ["website.read"] },
      },
    ],
  },
  {
    label: "Institute & Team",
    items: [
      {
        title: "Branches",
        href: "/branches",
        icon: MapPinIcon,
        access: { anyPermissions: ["branches.read", "branches.manage"] },
      },
      {
        title: "Professors",
        href: "/professors",
        icon: UserRoundIcon,
        access: {
          anyPermissions: [
            "professors.read",
            "professors.manage",
            "academic.professor_assignments.read",
            "academic.professor_assignments.manage",
          ],
        },
      },
      {
        title: "Members & Invitations",
        href: "/members",
        icon: UserCheckIcon,
        access: {
          anyPermissions: ["members.read", "members.manage", "members.invite"],
        },
      },
      {
        title: "Staff Management",
        href: "/staff",
        icon: BriefcaseIcon,
        access: {
          anyPermissions: ["employees.read", "employees.manage"],
        },
      },
      {
        title: "Roles & Permissions",
        href: "/roles",
        icon: ShieldCheckIcon,
        access: {
          anyPermissions: ["roles.manage", "members.manage"],
        },
      },
    ],
  },
]

export const settingsNavItem: NavItem = {
  title: "Settings",
  href: "/settings",
  icon: SettingsIcon,
  access: {
    anyPermissions: [
      "institute.read",
      "institute.update",
      "branches.read",
      "branches.manage",
      "roles.manage",
      "members.read",
      "members.manage",
      "members.invite",
      "employees.read",
      "employees.manage",
      "academic.sessions.read",
      "academic.sessions.manage",
      "academic.courses.read",
      "academic.courses.manage",
      ...COMMUNICATION_SETTINGS_ACCESS_PERMISSIONS,
      ...COMMUNICATION_USAGE_ACCESS_PERMISSIONS,
    ],
  },
}

export function isNavItemActive(pathname: string, href: string, exact = false): boolean {
  return pathname === href || (!exact && pathname.startsWith(`${href}/`))
}

/** Finds the nav item for the current path. */
export function findNavItem(pathname: string): NavItem | null {
  const allItems = [...navGroups.flatMap((group) => group.items), settingsNavItem]
  return allItems.find((item) => isNavItemActive(pathname, item.href, item.exact)) ?? null
}
