"use client"

import Link from "next/link"

import { cn } from "@/lib/utils"

import { COMMUNICATION_USAGE_ROUTES } from "../constants"

export function CommunicationUsageSubNav({
  active,
  canViewUsage,
  canViewPricing,
  canViewCredits,
}: {
  active: "usage" | "pricing" | "transactions"
  canViewUsage: boolean
  canViewPricing: boolean
  canViewCredits: boolean
}) {
  const items = [
    {
      key: "usage" as const,
      label: "Usage & allowances",
      href: COMMUNICATION_USAGE_ROUTES.usage.href,
      visible: canViewUsage,
    },
    {
      key: "pricing" as const,
      label: "Pricing",
      href: COMMUNICATION_USAGE_ROUTES.pricing.href,
      visible: canViewPricing,
    },
    {
      key: "transactions" as const,
      label: "Credits & transactions",
      href: COMMUNICATION_USAGE_ROUTES.transactions.href,
      visible: canViewCredits,
    },
  ].filter((item) => item.visible)

  return (
    <nav
      aria-label="Communication usage sections"
      className="flex flex-wrap items-center gap-6 border-b"
    >
      {items.map((item) => {
        const isActive = active === item.key
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors",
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
