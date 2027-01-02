"use client"

import { useRef, useState } from "react"
import { ChevronRightIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  navGroups,
  isNavItemActive,
  settingsNavItem,
  type NavGroup,
  type NavItem,
} from "@/config/navigation"
import { useAuthorization, type AccessRequirement } from "@/features/institutes"
import type { NavBadge } from "@/lib/data/sidebar"
import { cn } from "@/lib/utils"

import { NavLink } from "./nav-link"
import { SidebarSearch } from "./sidebar-search"

function filterGroups(
  groups: NavGroup[],
  query: string,
  canAccessItem: (item: NavItem) => boolean
) {
  const q = query.trim().toLowerCase()
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          canAccessItem(item) &&
          (!q || item.title.toLowerCase().includes(q))
      ),
    }))
    .filter((group) => group.items.length > 0)
}

const SettingsIcon = settingsNavItem.icon

export function SidebarSettingsGroup() {
  const { isReady, canAccess } = useAuthorization()

  if (!isReady || !canAccess(settingsNavItem.access)) {
    return null
  }

  return (
    <SidebarGroup className="mt-auto">
      <SidebarMenu>
        <NavLink
          href={settingsNavItem.href}
          title={settingsNavItem.title}
          icon={
            <SettingsIcon className="duration-500! group-hover/menu-button:rotate-90" />
          }
        />
      </SidebarMenu>
    </SidebarGroup>
  )
}

export function SidebarNav({ badges = {} }: { badges?: Record<string, NavBadge> }) {
  const { state: sidebarState, isMobile } = useSidebar()
  const { isLoading, isReady, canAccess } = useAuthorization()
  const [query, setQuery] = useState("")
  const [hoveredGroup, setHoveredGroup] = useState<string | null>(null)
  const closeFlyoutTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [groupState, setGroupState] = useState<{ pathname: string | null; open: string | null }>({
    pathname: null,
    open: "Attendance",
  })
  const pathname = usePathname()

  const canAccessNavItem = (item: { access?: AccessRequirement }) => {
    if (!item.access) {
      return true
    }
    return isReady && canAccess(item.access)
  }

  const groups = filterGroups(navGroups, query, canAccessNavItem)
  const sidebarCollapsed = sidebarState === "collapsed"
  const activeGroupLabel = groups.find((group) =>
    group.label !== "Overview" &&
    group.items.some((item) => isNavItemActive(pathname, item.href, item.exact))
  )?.label

  // Keep the current destination visible when navigation changes. Users can still fold
  // that group again after arriving, and search results always open their matching groups.
  const openGroup = groupState.pathname === pathname || !activeGroupLabel || groupState.open === activeGroupLabel
    ? groupState.open
    : activeGroupLabel

  const setGroupOpen = (label: string, open: boolean) => {
    setGroupState({
      pathname,
      open: open ? label : null,
    })
  }
  const cancelFlyoutClose = () => {
    if (closeFlyoutTimer.current) {
      clearTimeout(closeFlyoutTimer.current)
      closeFlyoutTimer.current = null
    }
  }
  const scheduleFlyoutClose = () => {
    cancelFlyoutClose()
    closeFlyoutTimer.current = setTimeout(() => setHoveredGroup(null), 140)
  }
  // Counts links across all groups so the entrance animation runs top to bottom.
  let linkIndex = 0

  return (
    <>
      <div className="px-2 pt-1 group-data-[collapsible=icon]:hidden">
        <SidebarSearch value={query} onChange={setQuery} />
      </div>
      {groups.length === 0 && !isLoading && (
        <p className="px-4 py-2 text-xs text-muted-foreground animate-in fade-in">No pages match “{query}”.</p>
      )}
      {groups.map((group) => {
          const groupId = `sidebar-group-${group.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
          const groupIsOpen = query.trim() !== "" || openGroup === group.label
          const GroupIcon = group.items[0].icon

          return (
            <SidebarGroup key={group.label} className="py-1">
              {group.label === "Overview" ? (
                <SidebarMenu>
                  {group.items.map(({ href, title, icon: Icon, exact }) => (
                    <NavLink
                      key={href}
                      href={href}
                      title={title}
                      icon={<Icon />}
                      exact={exact}
                      index={linkIndex++}
                      badge={badges[href]}
                    />
                  ))}
                </SidebarMenu>
              ) : (
                sidebarCollapsed && !isMobile ? (
                  <DropdownMenu
                    open={hoveredGroup === group.label}
                    onOpenChange={(open) => {
                      if (open) setHoveredGroup(group.label)
                      else setHoveredGroup(null)
                    }}
                  >
                    <SidebarMenu>
                      <SidebarMenuItem>
                        <DropdownMenuTrigger
                          render={
                            <SidebarMenuButton
                              isActive={group.items.some((item) => isNavItemActive(pathname, item.href, item.exact))}
                              onPointerEnter={() => {
                                cancelFlyoutClose()
                                setHoveredGroup(group.label)
                              }}
                              onPointerLeave={scheduleFlyoutClose}
                            />
                          }
                        >
                          <GroupIcon />
                          <span>{group.label}</span>
                          <ChevronRightIcon className="ml-auto size-4 text-muted-foreground" />
                        </DropdownMenuTrigger>
                      </SidebarMenuItem>
                    </SidebarMenu>
                    <DropdownMenuContent
                      className="min-w-48 rounded-lg data-open:duration-200 data-closed:duration-150"
                      side="right"
                      align="start"
                      sideOffset={8}
                      onPointerEnter={cancelFlyoutClose}
                      onPointerLeave={scheduleFlyoutClose}
                    >
                      <DropdownMenuGroup>
                        <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                        {group.items.map(({ href, title, exact }) => {
                          const active = isNavItemActive(pathname, href, exact)
                          return (
                            <DropdownMenuItem
                              key={href}
                              render={<Link href={href} />}
                              className={cn(active && "bg-accent font-medium text-accent-foreground")}
                            >
                              <span>{title}</span>
                              {badges[href] ? (
                                <span className="ml-auto rounded-full bg-muted px-1.5 text-[11px] leading-5 text-muted-foreground">
                                  {badges[href].count}
                                </span>
                              ) : null}
                            </DropdownMenuItem>
                          )
                        })}
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <Collapsible
                    open={groupIsOpen}
                    onOpenChange={(open) => setGroupOpen(group.label, open)}
                    className="group/collapsible"
                  >
                    <SidebarMenu>
                      <SidebarMenuItem>
                        <CollapsibleTrigger
                          render={<SidebarMenuButton isActive={group.items.some((item) => isNavItemActive(pathname, item.href, item.exact))} />}
                        >
                          <GroupIcon />
                          <span>{group.label}</span>
                          <ChevronRightIcon className={cn("ml-auto size-4 text-muted-foreground transition-transform duration-200 group-data-[collapsible=icon]:hidden", groupIsOpen && "rotate-90")} />
                        </CollapsibleTrigger>
                      </SidebarMenuItem>
                      <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-250 ease-in-out data-[starting-style]:h-0 data-[ending-style]:h-0 motion-reduce:transition-none">
                        <SidebarMenuSub id={groupId}>
                          {group.items.map(({ href, title, exact }) => (
                            <NavLink
                              key={href}
                              href={href}
                              title={title}
                              nested
                              exact={exact}
                              index={linkIndex++}
                              badge={badges[href]}
                            />
                          ))}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenu>
                  </Collapsible>
                )
              )}
            </SidebarGroup>
          )
        })}
      {isLoading ? (
          <SidebarGroup>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        ) : null}
    </>
  )
}
