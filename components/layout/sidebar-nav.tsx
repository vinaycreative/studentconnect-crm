"use client"

import { useState } from "react"
import { ChevronRightIcon } from "lucide-react"

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  navGroups,
  settingsNavItem,
  type NavGroup,
  type NavItem,
} from "@/config/navigation"
import { useAuthorization, type AccessRequirement } from "@/features/institutes"
import type { NavBadge } from "@/lib/data/sidebar"
import { cn } from "@/lib/utils"

import { NavLink } from "./nav-link"
import { SidebarSearch } from "./sidebar-search"

const bubbleClasses = cn(
  "relative flex flex-col transition-[border-color,background-color,box-shadow] duration-200",
  "collapsed:mx-auto collapsed:my-auto collapsed:rounded-full collapsed:border collapsed:bg-background collapsed:p-1 collapsed:shadow-md",
  "dark:collapsed:bg-sidebar-accent",
)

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
    <SidebarGroup className="mt-auto collapsed:hidden">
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
  const { toggleSidebar } = useSidebar()
  const { isLoading, isReady, canAccess } = useAuthorization()
  const [query, setQuery] = useState("")

  const canAccessNavItem = (item: { access?: AccessRequirement }) => {
    if (!item.access) {
      return true
    }
    return isReady && canAccess(item.access)
  }

  const groups = filterGroups(navGroups, query, canAccessNavItem)
  const showSettingsInBubble = canAccessNavItem(settingsNavItem)
  // Counts links across all groups so the entrance animation runs top to bottom.
  let linkIndex = 0

  return (
    <>
      <div className="px-2 pt-1 collapsed:hidden">
        <SidebarSearch value={query} onChange={setQuery} />
      </div>
      {groups.length === 0 && !isLoading && (
        <p className="px-4 py-2 text-xs text-muted-foreground animate-in fade-in">No pages match “{query}”.</p>
      )}
      {/* Collapsed, the menu becomes one floating "bubble" centred in the sidebar. */}
      <div className={bubbleClasses}>
        {/* Collapsed only: a small tab that grows out of the bubble's right edge and
            opens the sidebar. Same fill and outline as the bubble, no left border,
            and it covers the bubble's edge so the two read as one shape. */}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Open sidebar"
          className="group/handle absolute top-1/2 -right-[15px] z-30 hidden h-10 w-[15px] -translate-y-1/2 items-center justify-center rounded-r-full border border-l-0 bg-background text-muted-foreground shadow-[3px_2px_4px_-2px_rgb(0_0_0/0.08)] transition-colors duration-200 hover:text-foreground collapsed:flex dark:bg-sidebar-accent"
        >
          <ChevronRightIcon className="-ml-0.5 size-3 transition-transform duration-200 group-hover/handle:translate-x-0.5" />
        </button>
        {groups.map((group, groupIndex) => (
          <SidebarGroup key={group.label} className="py-1.5 collapsed:p-0">
            {groupIndex > 0 && <div className="mx-auto my-1.5 hidden h-px w-4 bg-border collapsed:block" />}
            <SidebarGroupLabel className="text-xs font-medium tracking-normal normal-case text-sidebar-foreground/60 collapsed:hidden">
              {group.label}
            </SidebarGroupLabel>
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
          </SidebarGroup>
        ))}
        {isLoading ? (
          <SidebarGroup className="collapsed:hidden">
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
        {/* Collapsed only: Settings closes the bubble (expanded, it sits at the bottom of the sidebar). */}
        {showSettingsInBubble ? (
          <SidebarGroup className="hidden collapsed:flex collapsed:p-0">
            <div className="mx-auto my-1.5 h-px w-4 bg-border" />
            <SidebarMenu>
              <NavLink
                href={settingsNavItem.href}
                title={settingsNavItem.title}
                icon={<SettingsIcon className="duration-500! group-hover/menu-button:rotate-90" />}
              />
            </SidebarMenu>
          </SidebarGroup>
        ) : null}
      </div>
    </>
  )
}
