"use client"

import Link from "next/link"
import {
  BellIcon,
  ChevronsUpDownIcon,
  Loader2Icon,
  LogOutIcon,
  SettingsIcon,
  UserRoundIcon,
} from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenuButton,
  useSidebar,
} from "@/components/ui/sidebar"
import { settingsNavItem } from "@/config/navigation"
import { useAuth, useLogout } from "@/features/auth"
import { useAuthorization } from "@/features/institutes"
import type { CurrentUser } from "@/lib/data/institute"

type DisplayUser = {
  name: string
  subtitle: string
  initials: string
}

function getAccountInitials(identifier: string | null | undefined): string {
  if (!identifier) {
    return "SC"
  }
  const letters = identifier.replace(/[^a-zA-Z0-9]/g, "")
  return (letters.slice(0, 2) || "SC").toUpperCase()
}

function UserSummary({ user }: { user: DisplayUser }) {
  return (
    <>
      <div className="relative shrink-0">
        <Avatar className="size-8 rounded-lg">
          <AvatarFallback className="rounded-lg">{user.initials}</AvatarFallback>
        </Avatar>
        {/* "Online" dot with a soft pulse. */}
        <span className="absolute -right-0.5 -bottom-0.5 flex size-2.5">
          <span className="absolute inline-flex size-full rounded-full bg-brand opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2.5 rounded-full bg-brand ring-2 ring-sidebar" />
        </span>
      </div>
      <div className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{user.name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {user.subtitle}
        </span>
      </div>
    </>
  )
}

export function NavUser({
  user,
  placement = "sidebar",
}: {
  user: CurrentUser
  placement?: "sidebar" | "header"
}) {
  const { isMobile } = useSidebar()
  const { account } = useAuth()
  const { isReady, canAccess } = useAuthorization()
  const logoutMutation = useLogout()
  const canViewSettings = isReady && canAccess(settingsNavItem.access)

  const displayUser: DisplayUser = account
    ? {
        name: account.email ?? account.phone ?? "Signed in",
        subtitle:
          account.email && account.phone
            ? account.phone
            : `Account · ${account.status}`,
        initials: getAccountInitials(account.email ?? account.phone),
      }
    : {
        name: user.name,
        subtitle: user.email,
        initials: user.initials,
      }

  return (
    <div className={placement === "sidebar" ? "w-full" : "shrink-0"}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={placement === "sidebar" ? (
            <SidebarMenuButton size="lg" className="aria-expanded:bg-sidebar-accent" />
          ) : (
            <button
              type="button"
              aria-label={`Account menu for ${displayUser.name}`}
              className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-background text-xs font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          )}
        >
          {placement === "sidebar" ? (
            <>
              <UserSummary user={displayUser} />
              <ChevronsUpDownIcon className="ml-auto size-4 text-muted-foreground transition-colors group-data-[collapsible=icon]:hidden group-hover/menu-button:text-foreground" />
            </>
          ) : (
            <span aria-hidden="true">{displayUser.initials}</span>
          )}
        </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile || placement === "header" ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5">
                  <UserSummary user={displayUser} />
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem>
                <UserRoundIcon />
                Account
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/communication/notifications" />}>
                <BellIcon />
                Notifications
              </DropdownMenuItem>
              {canViewSettings ? (
                <DropdownMenuItem render={<Link href="/settings" />}>
                  <SettingsIcon />
                  Settings
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={logoutMutation.isPending}
              onClick={() => logoutMutation.mutate()}
            >
              {logoutMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <LogOutIcon />
              )}
              {logoutMutation.isPending ? "Signing out…" : "Log out"}
            </DropdownMenuItem>
          </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
