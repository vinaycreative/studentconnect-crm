"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BellIcon,
  FileTextIcon,
  SlidersHorizontalIcon,
  WalletIcon,
  WorkflowIcon,
  type LucideIcon,
} from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import { useAuthorization } from "@/features/institutes"
import { cn } from "@/lib/utils"

import {
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_SETTINGS_ROUTES,
  COMMUNICATION_USAGE_ACCESS_PERMISSIONS,
  COMMUNICATION_USAGE_ROUTES,
} from "../constants"

export type CommunicationSettingsSectionKey =
  | "automation"
  | "notifications"
  | "channels"
  | "templates"
  | "usage"

export type CommunicationSettingsNavItem = {
  key: CommunicationSettingsSectionKey
  label: string
  href: string
  matchPrefix: string
  icon: LucideIcon
}

export type CommunicationSettingsPermissionFlags = {
  canManageSettings: boolean
  canViewProviders: boolean
  canViewTemplates: boolean
  canViewUsageOrCredits: boolean
  canViewUsageOverview: boolean
  canViewCredits: boolean
}

export function getCommunicationSettingsNavItems(
  flags: CommunicationSettingsPermissionFlags
): CommunicationSettingsNavItem[] {
  const items: CommunicationSettingsNavItem[] = []

  if (flags.canManageSettings) {
    items.push({
      key: "automation",
      label: "Automation",
      href: COMMUNICATION_SETTINGS_ROUTES.automation.href,
      matchPrefix: COMMUNICATION_SETTINGS_ROUTES.automation.href,
      icon: WorkflowIcon,
    })
  }

  items.push({
    key: "notifications",
    label: "Notifications",
    href: COMMUNICATION_SETTINGS_ROUTES.notifications.href,
    matchPrefix: COMMUNICATION_SETTINGS_ROUTES.notifications.href,
    icon: BellIcon,
  })

  if (flags.canManageSettings || flags.canViewProviders) {
    items.push({
      key: "channels",
      label: "Channels",
      href: flags.canManageSettings
        ? COMMUNICATION_SETTINGS_ROUTES.channels.href
        : COMMUNICATION_SETTINGS_ROUTES.providers.href,
      matchPrefix: COMMUNICATION_SETTINGS_ROUTES.channels.href,
      icon: SlidersHorizontalIcon,
    })
  }

  if (flags.canViewTemplates) {
    items.push({
      key: "templates",
      label: "Templates",
      href: COMMUNICATION_SETTINGS_ROUTES.templates.href,
      matchPrefix: COMMUNICATION_SETTINGS_ROUTES.templates.href,
      icon: FileTextIcon,
    })
  }

  if (flags.canViewUsageOrCredits) {
    items.push({
      key: "usage",
      label: "Usage & Credits",
      href: flags.canViewUsageOverview
        ? COMMUNICATION_USAGE_ROUTES.usage.href
        : COMMUNICATION_USAGE_ROUTES.credits.href,
      matchPrefix: COMMUNICATION_SETTINGS_ROUTES.usage.href,
      icon: WalletIcon,
    })
  }

  return items
}

export function resolveDefaultCommunicationSettingsHref(
  flags: CommunicationSettingsPermissionFlags
): string {
  if (flags.canManageSettings) {
    return COMMUNICATION_SETTINGS_ROUTES.automation.href
  }
  if (flags.canViewProviders) {
    return COMMUNICATION_SETTINGS_ROUTES.providers.href
  }
  if (flags.canViewTemplates) {
    return COMMUNICATION_SETTINGS_ROUTES.templates.href
  }
  if (flags.canViewUsageOverview) {
    return COMMUNICATION_USAGE_ROUTES.usage.href
  }
  if (flags.canViewCredits) {
    return COMMUNICATION_USAGE_ROUTES.credits.href
  }
  return COMMUNICATION_SETTINGS_ROUTES.notifications.href
}

export function isCommunicationSettingsItemActive(
  pathname: string,
  matchPrefix: string
): boolean {
  return pathname === matchPrefix || pathname.startsWith(`${matchPrefix}/`)
}

export function useCommunicationSettingsFlags(): {
  isLoading: boolean
  isReady: boolean
  flags: CommunicationSettingsPermissionFlags
} {
  const { isLoading, isReady, canAccess } = useAuthorization()

  const canManageSettings =
    isReady &&
    canAccess({ anyPermissions: [COMMUNICATION_PERMISSIONS.settingsManage] })
  const canViewProviders =
    isReady &&
    canAccess({
      anyPermissions: [
        COMMUNICATION_PERMISSIONS.providersRead,
        COMMUNICATION_PERMISSIONS.providersManage,
      ],
    })
  const canViewTemplates =
    isReady &&
    canAccess({
      anyPermissions: [
        COMMUNICATION_PERMISSIONS.templatesRead,
        COMMUNICATION_PERMISSIONS.templatesManage,
      ],
    })
  const canViewUsageOrCredits =
    isReady &&
    canAccess({ anyPermissions: COMMUNICATION_USAGE_ACCESS_PERMISSIONS })
  const canViewUsageOverview =
    isReady &&
    canAccess({
      anyPermissions: [
        COMMUNICATION_PERMISSIONS.accountingRead,
        COMMUNICATION_PERMISSIONS.requestsRead,
      ],
    })
  const canViewCredits =
    isReady &&
    canAccess({
      anyPermissions: [
        COMMUNICATION_PERMISSIONS.accountingRead,
        COMMUNICATION_PERMISSIONS.creditsRead,
        COMMUNICATION_PERMISSIONS.creditsPurchase,
      ],
    })

  return {
    isLoading,
    isReady,
    flags: {
      canManageSettings,
      canViewProviders,
      canViewTemplates,
      canViewUsageOrCredits,
      canViewUsageOverview,
      canViewCredits,
    },
  }
}

export function CommunicationSettingsLayout({
  children,
}: {
  children: ReactNode
}) {
  const pathname = usePathname()
  const { isLoading, isReady, flags } = useCommunicationSettingsFlags()
  const items = isReady ? getCommunicationSettingsNavItems(flags) : []

  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
      <aside className="shrink-0 md:w-48">
        <p className="mb-2 hidden px-2.5 text-xs font-medium text-muted-foreground md:block">
          Communication settings
        </p>
        {isLoading || !isReady ? (
          <div
            className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0"
            aria-busy="true"
            aria-label="Loading communication settings navigation"
          >
            <Skeleton className="h-8 w-28 shrink-0 rounded-lg md:w-full" />
            <Skeleton className="h-8 w-28 shrink-0 rounded-lg md:w-full" />
            <Skeleton className="h-8 w-24 shrink-0 rounded-lg md:w-full" />
          </div>
        ) : (
          <nav
            aria-label="Communication settings"
            className="flex gap-1 overflow-x-auto border-b pb-2 md:flex-col md:overflow-visible md:border-b-0 md:pb-0"
          >
            {items.map((item) => {
              const Icon = item.icon
              const active = isCommunicationSettingsItemActive(
                pathname,
                item.matchPrefix
              )
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    active
                      ? "bg-accent font-medium text-foreground"
                      : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-brand" : "text-muted-foreground"
                    )}
                  />
                  <span className="whitespace-nowrap">{item.label}</span>
                </Link>
              )
            })}
          </nav>
        )}
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
