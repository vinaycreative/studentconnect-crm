"use client"

import Link from "next/link"

import { cn } from "@/lib/utils"

import { COMMUNICATION_SETTINGS_ROUTES } from "../constants"

export function CommunicationSettingsSubNav({
  active,
  canViewProviders,
  canManageSettings,
}: {
  active: "channels" | "policies" | "providers" | "senders" | "preferences"
  canViewProviders: boolean
  canManageSettings: boolean
}) {
  const items = [
    {
      key: "channels" as const,
      label: COMMUNICATION_SETTINGS_ROUTES.channels.title,
      href: COMMUNICATION_SETTINGS_ROUTES.channels.href,
      visible: canManageSettings,
    },
    {
      key: "policies" as const,
      label: COMMUNICATION_SETTINGS_ROUTES.policies.title,
      href: COMMUNICATION_SETTINGS_ROUTES.policies.href,
      visible: canManageSettings,
    },
    {
      key: "providers" as const,
      label: COMMUNICATION_SETTINGS_ROUTES.providers.title,
      href: COMMUNICATION_SETTINGS_ROUTES.providers.href,
      visible: canViewProviders,
    },
    {
      key: "senders" as const,
      label: COMMUNICATION_SETTINGS_ROUTES.senders.title,
      href: COMMUNICATION_SETTINGS_ROUTES.senders.href,
      visible: canViewProviders,
    },
  ].filter((item) => item.visible)

  return (
    <nav
      aria-label="Communication channel sections"
      className="flex items-center gap-5 overflow-x-auto border-b"
    >
      {items.map((item) => {
        const isActive = active === item.key
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              isActive
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
