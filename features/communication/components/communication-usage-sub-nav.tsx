"use client"

import Link from "next/link"

import { cn } from "@/lib/utils"

import { COMMUNICATION_USAGE_ROUTES } from "../constants"

export function CommunicationUsageSubNav({
  active,
  canViewUsage,
  canViewPricing,
  canViewCredits,
  canViewTransactions,
}: {
  active: "usage" | "pricing" | "credits" | "transactions"
  canViewUsage: boolean
  canViewPricing: boolean
  canViewCredits: boolean
  canViewTransactions?: boolean
}) {
  const showTransactions = canViewTransactions ?? canViewCredits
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
      key: "credits" as const,
      label: "Credits",
      href: COMMUNICATION_USAGE_ROUTES.credits.href,
      visible: canViewCredits,
    },
    {
      key: "transactions" as const,
      label: "Transactions",
      href: COMMUNICATION_USAGE_ROUTES.transactions.href,
      visible: showTransactions,
    },
  ].filter((item) => item.visible)

  return (
    <nav
      aria-label="Communication usage sections"
      className="flex items-center gap-5 overflow-x-auto border-b"
    >
      {items.map((item) => {
        const isActive = active === item.key
        return (
          <Link
            key={item.key}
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
