"use client"

import { usePathname } from "next/navigation"

import { findNavItem } from "@/config/navigation"

const SELF_SCOPED_PAGE_TITLES: Readonly<Record<string, string>> = {
  "/communication/notifications": "Notifications",
  "/communication/settings": "Communication settings",
  "/communication/settings/automation": "Automation",
  "/communication/settings/notifications": "Notifications",
  "/communication/settings/channels": "Channels",
  "/communication/settings/channels/policies": "Institute policies",
  "/communication/settings/channels/providers": "Providers",
  "/communication/settings/channels/senders": "Sender identities",
  "/communication/settings/templates": "Templates",
  "/communication/settings/usage": "Usage & Credits",
  "/communication/settings/usage/pricing": "Channel pricing",
  "/communication/settings/usage/credits": "Credits",
  "/communication/settings/usage/transactions": "Transactions",
  "/settings/communication/preferences": "Notification preferences",
}

/** The current page's name, from the nav config. Fades in on each page change. */
export function PageTitle() {
  const pathname = usePathname()
  const title = SELF_SCOPED_PAGE_TITLES[pathname] ?? findNavItem(pathname)?.title
  if (!title) return null

  return (
    <h2
      key={pathname}
      className="truncate text-sm font-semibold duration-300 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1"
    >
      {title}
    </h2>
  )
}
