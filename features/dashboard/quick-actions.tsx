"use client"

import Link from "next/link"
import {
  BookPlusIcon,
  ChevronRightIcon,
  UserPlusIcon,
  UsersRoundIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react"

import { SectionCard } from "@/components/shared/section-card"
import { useAuthorization, type AccessRequirement } from "@/features/institutes"

type QuickAction = {
  label: string
  description: string
  href: string
  icon: LucideIcon
  access: AccessRequirement
}

const quickActions: QuickAction[] = [
  {
    label: "Add student",
    description: "Enrol a new admission",
    href: "/students",
    icon: UserPlusIcon,
    access: { ownerOnly: true },
  },
  {
    label: "Record payment",
    description: "Log a fee and issue a receipt",
    href: "/fees",
    icon: WalletIcon,
    access: { ownerOnly: true },
  },
  {
    label: "Create batch",
    description: "Group students for a course",
    href: "/batches",
    icon: UsersRoundIcon,
    access: { anyPermissions: ["academic.batches.manage"] },
  },
  {
    label: "Add course",
    description: "Set up a course and subjects",
    href: "/courses",
    icon: BookPlusIcon,
    access: { anyPermissions: ["academic.courses.manage"] },
  },
]

export function QuickActions() {
  const { isReady, canAccess } = useAuthorization()

  if (!isReady) {
    return null
  }

  const permittedActions = quickActions.filter((action) =>
    canAccess(action.access)
  )
  if (permittedActions.length === 0) {
    return null
  }

  return (
    <SectionCard title="Quick actions" description="Common tasks, one click away.">
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {permittedActions.map(({ label, description, href, icon: Icon }) => (
          <li key={label}>
            <Link
              href={href}
              className="group flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background">
                <Icon className="size-4 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{label}</p>
                <p className="truncate text-xs text-muted-foreground">{description}</p>
              </div>
              <ChevronRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  )
}
