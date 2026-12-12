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

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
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

/** The sidebar's main call to action: start any common record. Hidden when collapsed or unauthorized. */
export function QuickCreate() {
  const { isMobile } = useSidebar()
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
    <SidebarMenu className="collapsed:hidden">
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                tooltip="Quick create"
                className="justify-center bg-primary font-medium text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 hover:text-primary-foreground active:scale-[0.98] active:bg-primary/90 active:text-primary-foreground aria-expanded:bg-primary/90 aria-expanded:text-primary-foreground"
              />
            }
          >
            {/* The plus turns into an "x" while the menu is open. */}
            <PlusIcon className="transition-transform duration-300 group-aria-expanded/menu-button:rotate-45" />
            <span>Quick create</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-52 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="start"
            sideOffset={4}
          >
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
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
