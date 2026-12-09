import Link from "next/link"
import {
  ArrowRightIcon,
  Building2Icon,
  CalendarCogIcon,
  GlobeIcon,
  MapPinIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from "lucide-react"

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

type SettingsSection = {
  title: string
  description: string
  icon: LucideIcon
  href?: string
}

// Settings areas from the product doc (modules 1–3, 24 and "Settings → Domains").
const sections: SettingsSection[] = [
  { title: "Institute profile", description: "Name, logo, contact details and branding.", icon: Building2Icon },
  {
    title: "Branches",
    description: "Add and manage your institute's branches.",
    icon: MapPinIcon,
    href: "/branches",
  },
  { title: "Users & roles", description: "Who can sign in and what each role can do.", icon: ShieldCheckIcon },
  { title: "Academic settings", description: "Sessions, grading and attendance rules.", icon: CalendarCogIcon },
  { title: "Domains", description: "Connect your own domains to the CRM, website and student portal.", icon: GlobeIcon },
]

export function SettingsSections() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {sections.map(({ title, description, icon: Icon, href }) => {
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
