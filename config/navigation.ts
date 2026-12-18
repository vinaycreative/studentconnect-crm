import {
  BookOpenIcon,
  BriefcaseIcon,
  CalendarRangeIcon,
  ClipboardCheckIcon,
  CreditCardIcon,
  ClipboardPenLineIcon,
  DoorOpenIcon,
  GraduationCapIcon,
  LayoutDashboardIcon,
  LibraryIcon,
  MapPinIcon,
  MessageSquareTextIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UserRoundIcon,
  UserCheckIcon,
  UsersIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react"

import type { AccessRequirement } from "@/features/institutes/authorization"

export type NavItem = {
  title: string
  href: string
  icon: LucideIcon
  access?: AccessRequirement
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

// Single source of truth for the sidebar, header breadcrumb, and route authorization.
export const navGroups: NavGroup[] = [
  {
    label: "Main menu",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon },
      {
        title: "Enquiries",
        href: "/enquiries",
        icon: MessageSquareTextIcon,
        access: {
          anyPermissions: ["student.enquiries.read", "student.enquiries.manage"],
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
      {
        title: "Reception Attendance",
        href: "/attendance",
        icon: ClipboardCheckIcon,
        access: {
          anyPermissions: [
            "institute.attendance.read",
            "institute.attendance.manage",
            "institute.attendance.correct",
          ],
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
        title: "Fees & Finance",
        href: "/fees",
        icon: WalletIcon,
        access: {
          anyPermissions: ["student.fees.read", "student.fees.manage"],
        },
      },
      {
        title: "Branches",
        href: "/branches",
        icon: MapPinIcon,
        access: { anyPermissions: ["branches.read", "branches.manage"] },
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
    ],
  },
  {
    label: "People",
    items: [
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
    ],
  },
}

export function isNavItemActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Finds the nav item for the current path. */
export function findNavItem(pathname: string): NavItem | null {
  const allItems = [...navGroups.flatMap((group) => group.items), settingsNavItem]
  return allItems.find((item) => isNavItemActive(pathname, item.href)) ?? null
}
