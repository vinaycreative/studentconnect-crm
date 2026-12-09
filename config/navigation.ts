import {
  BookOpenIcon,
  BriefcaseIcon,
  CalendarRangeIcon,
  DoorOpenIcon,
  GraduationCapIcon,
  LayoutDashboardIcon,
  MapPinIcon,
  MessageSquareTextIcon,
  SettingsIcon,
  UserRoundIcon,
  UsersIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  title: string
  href: string
  icon: LucideIcon
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

// Single source of truth for the sidebar and the header breadcrumb.
export const navGroups: NavGroup[] = [
  {
    label: "Main menu",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon },
      { title: "Enquiries", href: "/enquiries", icon: MessageSquareTextIcon },
      { title: "Students", href: "/students", icon: GraduationCapIcon },
      { title: "Fees & Finance", href: "/fees", icon: WalletIcon },
      { title: "Branches", href: "/branches", icon: MapPinIcon },
    ],
  },
  {
    label: "Academics",
    items: [
      { title: "Courses & Subjects", href: "/courses", icon: BookOpenIcon },
      { title: "Batches", href: "/batches", icon: UsersIcon },
      { title: "Sessions", href: "/sessions", icon: CalendarRangeIcon },
      { title: "Classrooms", href: "/classrooms", icon: DoorOpenIcon },
    ],
  },
  {
    label: "People",
    items: [
      { title: "Professors", href: "/professors", icon: UserRoundIcon },
      { title: "Staff Management", href: "/staff", icon: BriefcaseIcon },
    ],
  },
]

export const settingsNavItem: NavItem = {
  title: "Settings",
  href: "/settings",
  icon: SettingsIcon,
}

export function isNavItemActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Finds the nav item for the current path. */
export function findNavItem(pathname: string): NavItem | null {
  const allItems = [...navGroups.flatMap((group) => group.items), settingsNavItem]
  return allItems.find((item) => isNavItemActive(pathname, item.href)) ?? null
}
