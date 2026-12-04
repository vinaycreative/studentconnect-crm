"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar"
import { isNavItemActive } from "@/config/navigation"
import type { NavBadge } from "@/lib/data/sidebar"
import { cn } from "@/lib/utils"

type NavLinkProps = {
  href: string
  title: string
  // A rendered icon element: component functions can't be passed
  // from Server Components to this Client Component.
  icon: ReactNode
  /** Position in the menu; staggers the entrance animation. */
  index?: number
  badge?: NavBadge
}

const linkClasses = cn(
  "relative text-muted-foreground transition-all duration-200 ease-out",
  // Hover: the icon lifts slightly and the label eases to the right.
  "[&_svg]:transition-transform [&_svg]:duration-200 hover:[&_svg]:scale-110",
  "[&>span]:transition-transform [&>span]:duration-200 hover:[&>span]:translate-x-0.5",
  "active:scale-[0.98]",
  // Active: a raised pill with a green icon...
  "data-active:bg-background data-active:text-foreground data-active:shadow-xs data-active:ring-1 data-active:ring-sidebar-border",
  "data-active:hover:bg-background dark:data-active:bg-sidebar-accent data-active:[&_svg]:text-brand",
  // ...and an accent bar on the left that grows in when the page opens.
  "before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:scale-y-0 before:rounded-r-full before:bg-brand before:transition-transform before:duration-300",
  "data-active:before:scale-y-100 collapsed:before:hidden",
  // Collapsed: round buttons inside the bubble; the open page gets a green tint.
  "collapsed:rounded-full collapsed:data-active:bg-brand/15! collapsed:data-active:shadow-none collapsed:data-active:ring-0",
)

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
export function NavLink({ href, title, icon, index = 0, badge }: NavLinkProps) {
  const pathname = usePathname()

  return (
    <SidebarMenuItem
      className="duration-300 fill-mode-both motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-2"
      style={{ animationDelay: `${index * 35}ms` }}
    >
      <SidebarMenuButton
        render={<Link href={href} />}
        isActive={isNavItemActive(pathname, href)}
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
