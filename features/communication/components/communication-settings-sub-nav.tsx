"use client"

import Link from "next/link"

import { Button } from "@/components/ui/button"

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
    {
      key: "preferences" as const,
      label: COMMUNICATION_SETTINGS_ROUTES.preferences.title,
      href: COMMUNICATION_SETTINGS_ROUTES.preferences.href,
      visible: true,
    },
  ].filter((item) => item.visible)

  return (
    <nav
      aria-label="Communication settings sections"
      className="flex flex-wrap items-center gap-1 border-b pb-3"
    >
      {items.map((item) => (
        <Button
          key={item.href}
          variant={active === item.key ? "secondary" : "ghost"}
          size="sm"
          render={<Link href={item.href} />}
          aria-current={active === item.key ? "page" : undefined}
        >
          {item.label}
        </Button>
      ))}
    </nav>
  )
}
