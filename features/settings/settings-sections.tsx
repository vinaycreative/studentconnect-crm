"use client"

import Link from "next/link"
import {
  ArrowRightIcon,
  BriefcaseIcon,
  Building2Icon,
  CalendarCogIcon,
  CreditCardIcon,
  GlobeIcon,
  MapPinIcon,
  MessageSquareIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  COMMUNICATION_SETTINGS_ACCESS_PERMISSIONS,
  COMMUNICATION_SETTINGS_ROUTES,
  COMMUNICATION_USAGE_ACCESS_PERMISSIONS,
  COMMUNICATION_USAGE_ROUTES,
} from "@/features/communication/constants"
import { useAuthorization, type AccessRequirement } from "@/features/institutes"

type SettingsSection = {
  title: string
  description: string
  icon: LucideIcon
  href?: string
  access: AccessRequirement
}

// Settings areas from the product doc (modules 1–3, 24 and "Settings → Domains").
const sections: SettingsSection[] = [
  {
    title: "Institute profile",
    description: "Name, logo, contact details and branding.",
    icon: Building2Icon,
    href: "/settings/institute",
    access: { anyPermissions: ["institute.read", "institute.update"] },
  },
  {
    title: "Branches",
    description: "Add and manage your institute's branches.",
    icon: MapPinIcon,
    href: "/branches",
    access: { anyPermissions: ["branches.read", "branches.manage"] },
  },
  {
    title: "Members & invitations",
    description: "Manage institute members, roles, branch access, and CRM invitations.",
    icon: UserCheckIcon,
    href: "/members",
    access: {
      anyPermissions: ["members.read", "members.manage", "members.invite"],
    },
  },
  {
    title: "Staff management",
    description: "Manage employee profiles, designations, employment types, and lifecycle status.",
    icon: BriefcaseIcon,
    href: "/staff",
    access: {
      anyPermissions: ["employees.read", "employees.manage"],
    },
  },
  {
    title: "Roles & permissions",
    description: "Create custom roles and manage module permissions.",
    icon: ShieldCheckIcon,
    href: "/roles",
    access: {
      anyPermissions: ["roles.manage", "members.manage"],
    },
  },
  {
    title: "Academic settings",
    description: "Sessions, grading and attendance rules.",
    icon: CalendarCogIcon,
    access: {
      anyPermissions: [
        "academic.sessions.read",
        "academic.sessions.manage",
        "academic.courses.read",
        "academic.courses.manage",
      ],
    },
  },
  {
    title: "Subscription & plans",
    description: "Review institute entitlements, resource usage, subscription history, and published plans.",
    icon: CreditCardIcon,
    href: "/settings/subscription",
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
  },
  {
    title: "Communication settings",
    description: "Channels, providers, sender identities, and personal notification preferences.",
    icon: MessageSquareIcon,
    href: COMMUNICATION_SETTINGS_ROUTES.hub.href,
    access: { anyPermissions: COMMUNICATION_SETTINGS_ACCESS_PERMISSIONS },
  },
  {
    title: "Communication usage & credits",
    description: "Usage and allowances, channel pricing, credit purchases, and ledger transactions.",
    icon: WalletIcon,
    href: COMMUNICATION_USAGE_ROUTES.usage.href,
    access: { anyPermissions: COMMUNICATION_USAGE_ACCESS_PERMISSIONS },
  },
  {
    title: "Domains",
    description: "Connect your own domains to the CRM, website and student portal.",
    icon: GlobeIcon,
    access: { ownerOnly: true },
  },
]

export function SettingsSections() {
  const { isLoading, isReady, canAccess } = useAuthorization()

  if (isLoading || !isReady) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={index}>
            <CardHeader className="space-y-2">
              <Skeleton className="size-5 rounded-md" />
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-56" />
            </CardHeader>
          </Card>
        ))}
      </div>
    )
  }

  const permittedSections = sections.filter((section) =>
    canAccess(section.access)
  )

  if (permittedSections.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-2 py-10 text-center">
          <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShieldAlertIcon className="size-5" />
          </div>
          <p className="text-sm font-medium">No settings sections available</p>
          <p className="text-xs text-muted-foreground">
            Your current role does not have access to any settings areas.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {permittedSections.map(({ title, description, icon: Icon, href }) => {
        const card = (
          <Card
            className={
              href
                ? "h-full transition-colors hover:border-foreground/20 hover:bg-accent/40"
                : undefined
            }
          >
            <CardHeader>
              <div className="mb-2 flex items-center justify-between">
                <Icon className="size-5 text-muted-foreground" />
                {href ? (
                  <ArrowRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                ) : null}
              </div>
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
          </Card>
        )

        if (href) {
          return (
            <Link
              key={title}
              href={href}
              className="group block rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {card}
            </Link>
          )
        }

        return <div key={title}>{card}</div>
      })}
    </div>
  )
}
