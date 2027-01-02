"use client"

import Link from "next/link"
import {
  MessageSquarePlusIcon,
  PlusIcon,
  UserPlusIcon,
  UsersRoundIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuthorization, type AccessRequirement } from "@/features/institutes"

type CreateAction = {
  label: string
  href: string
  icon: LucideIcon
  access: AccessRequirement
}

// Each opens the page where that record lives; the create forms come later.
const createActions: CreateAction[] = [
  {
    label: "New enquiry",
    href: "/enquiries",
    icon: MessageSquarePlusIcon,
    access: { anyPermissions: ["student.enquiries.manage"] },
  },
  {
    label: "Add student",
    href: "/students",
    icon: UserPlusIcon,
    access: { ownerOnly: true },
  },
  {
    label: "Record payment",
    href: "/fees",
    icon: WalletIcon,
    access: { ownerOnly: true },
  },
  {
    label: "Create batch",
    href: "/batches",
    icon: UsersRoundIcon,
    access: { anyPermissions: ["academic.batches.manage"] },
  },
]

/** Header action for starting a common record. Hidden when unauthorized. */
export function QuickCreate() {
  const { isReady, canAccess } = useAuthorization()

  if (!isReady) {
    return null
  }

  const permittedActions = createActions.filter((action) =>
    canAccess(action.access)
  )
  if (permittedActions.length === 0) {
    return null
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button size="sm" className="gap-2 font-medium shadow-sm" />}
      >
        <PlusIcon className="size-4 transition-transform duration-200 group-aria-expanded:rotate-45" />
        <span>Quick create</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-52 rounded-lg" side="bottom" align="end" sideOffset={8}>
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-xs text-muted-foreground">Create</DropdownMenuLabel>
          {permittedActions.map(({ label, href, icon: Icon }) => (
            <DropdownMenuItem key={label} render={<Link href={href} />}>
              <Icon />
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
