"use client"

import Link from "next/link"
import { CheckIcon, ChevronsUpDownIcon, GraduationCapIcon } from "lucide-react"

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
import type { Institute } from "@/lib/data/institute"

/** Brand tile: a light sweep and a small tilt on hover. */
function LogoTile() {
  return (
    <div className="relative flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
      <GraduationCapIcon className="size-4 transition-transform duration-300 group-hover/menu-button:-rotate-12 group-hover/menu-button:scale-110" />
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover/menu-button:translate-x-full motion-reduce:hidden" />
    </div>
  )
}

// A user can belong to several institutes (product doc, section 6).
// The list comes from their memberships once authentication is in place.
export function InstituteSwitcher({ institutes }: { institutes: Institute[] }) {
  const { isMobile, state } = useSidebar()
  const [current] = institutes

  // Collapsed: just the logo (the arrow on the menu bubble opens the sidebar).
  if (state === "collapsed" && !isMobile) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" tooltip={current.name} render={<Link href="/dashboard" />}>
            <LogoTile />
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton size="lg" className="aria-expanded:bg-sidebar-accent" />
            }
          >
            <LogoTile />
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-semibold">{current.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                StudentConnect CRM
              </span>
            </div>
            <ChevronsUpDownIcon className="ml-auto text-muted-foreground transition-colors group-hover/menu-button:text-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="start"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                Institutes
              </DropdownMenuLabel>
              {institutes.map((institute) => (
                <DropdownMenuItem key={institute.id} className="gap-2 p-2">
                  <div className="flex size-6 items-center justify-center rounded-md border text-[10px] font-semibold">
                    {institute.initials}
                  </div>
                  {institute.name}
                  {institute.id === current.id && <CheckIcon className="ml-auto" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
