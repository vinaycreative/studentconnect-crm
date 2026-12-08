import type { LucideIcon } from "lucide-react"
import {
  BellIcon,
  ChartColumnIncreasingIcon,
  ChartLineIcon,
  CrownIcon,
  GlobeIcon,
  IdCardIcon,
  LayersIcon,
  LayoutTemplateIcon,
  MonitorIcon,
  QrCodeIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  SproutIcon,
} from "lucide-react"

/*
 * Subscription plans shown on the registration pricing step (from the
 * product's pricing sheet). Display only: the registration API has no plan
 * field yet, so the choice is not sent to the backend.
 */

export const SUBSCRIPTION_PLAN_IDS = [
  "starter",
  "growth",
  "professional",
] as const
export type SubscriptionPlanId = (typeof SUBSCRIPTION_PLAN_IDS)[number]

export type SubscriptionPlan = {
  id: SubscriptionPlanId
  name: string
  tagline: string
  /** Yearly price in INR. */
  priceYearly: number
  branches: number
  students: number
  icon: LucideIcon
  popular?: boolean
}

export const SUBSCRIPTION_PLANS: readonly SubscriptionPlan[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "Perfect for small institutes",
    priceYearly: 14_999,
    branches: 1,
    students: 500,
    icon: SproutIcon,
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "Ideal for growing institutes",
    priceYearly: 29_999,
    branches: 3,
    students: 2_500,
    icon: ChartColumnIncreasingIcon,
    popular: true,
  },
  {
    id: "professional",
    name: "Professional",
    tagline: "Built for large institutes",
    priceYearly: 59_999,
    branches: 10,
    students: 10_000,
    icon: CrownIcon,
  },
]

export const DEFAULT_PLAN_ID: SubscriptionPlanId = "growth"

/** Features included in every plan. */
export const PLAN_FEATURES: readonly { label: string; icon: LucideIcon }[] = [
  { label: "Complete ERP suite", icon: LayersIcon },
  { label: "Student portal", icon: MonitorIcon },
  { label: "Landing page", icon: LayoutTemplateIcon },
  { label: "QR attendance & reports", icon: QrCodeIcon },
  { label: "ID card generator", icon: IdCardIcon },
  { label: "Performance & analytics", icon: ChartLineIcon },
  { label: "SMS, WhatsApp & email alerts", icon: BellIcon },
  { label: "Custom domain mapping", icon: GlobeIcon },
]

export const PLAN_HIGHLIGHTS: readonly { label: string; icon: LucideIcon }[] = [
  { label: "Upgrade anytime", icon: RefreshCwIcon },
  { label: "No hidden costs", icon: ShieldCheckIcon },
]

const inrFormatter = new Intl.NumberFormat("en-IN")

export function formatInr(amount: number): string {
  return `₹${inrFormatter.format(amount)}`
}
