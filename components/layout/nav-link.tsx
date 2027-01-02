"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import {
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { isNavItemActive } from "@/config/navigation"
import type { NavBadge } from "@/lib/data/sidebar"
import { cn } from "@/lib/utils"

type NavLinkProps = {
  href: string
  title: string
  exact?: boolean
  // A rendered icon element: component functions can't be passed
  // from Server Components to this Client Component.
  icon?: ReactNode
  /** Submenu links use the parent icon and render as an indented text list. */
  nested?: boolean
  /** Position in the menu; staggers the entrance animation. */
  index?: number
  badge?: NavBadge
}

const linkClasses = "relative text-muted-foreground transition-colors"

const badgeTones = {
  brand: { pill: "bg-brand/15 text-brand", dot: "bg-brand" },
  alert: { pill: "bg-destructive/10 text-destructive", dot: "bg-destructive" },
} as const

/** A count next to the link; collapsed, it shrinks to a dot on the icon. */
function LinkBadge({ badge }: { badge: NavBadge }) {
  const tone = badgeTones[badge.tone]
  return (
    <>
      <SidebarMenuBadge
        aria-label={badge.label}
        className={cn("rounded-full px-1.5 text-[11px] animate-in zoom-in-50 duration-300", tone.pill)}
      >
        {badge.count}
      </SidebarMenuBadge>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1 right-1 hidden size-2 rounded-full ring-2 ring-background collapsed:block",
          tone.dot,
        )}
      />
    </>
  )
}

/** A sidebar link that highlights itself when its page is open. */
export function NavLink({ href, title, icon, nested = false, exact = false, index = 0, badge }: NavLinkProps) {
  const pathname = usePathname()
  const active = isNavItemActive(pathname, href, exact)

  if (nested) {
    return (
      <SidebarMenuSubItem>
        <SidebarMenuSubButton
          render={<Link href={href} />}
          isActive={active}
          className="text-muted-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground data-active:font-medium"
        >
          <span>{title}</span>
          {badge ? (
            <span className={cn("ml-auto rounded-full px-1.5 text-[11px] leading-5", badgeTones[badge.tone].pill)}>
              {badge.count}
            </span>
          ) : null}
        </SidebarMenuSubButton>
      </SidebarMenuSubItem>
    )
  }

  return (
    <SidebarMenuItem
      className="duration-300 fill-mode-both motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-2"
      style={{ animationDelay: `${index * 35}ms` }}
    >
      <SidebarMenuButton
        render={<Link href={href} />}
        isActive={active}
        tooltip={title}
        className={linkClasses}
      >
        {icon}
        <span>{title}</span>
      </SidebarMenuButton>
      {badge && <LinkBadge badge={badge} />}
    </SidebarMenuItem>
  )
}
