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
  exact?: boolean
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
  // Keep the current destination clear through its label and icon, without a filled pill.
  "data-active:bg-transparent! data-active:text-foreground data-active:font-medium data-active:shadow-none data-active:ring-0",
  "data-active:[&_svg]:text-brand",
  "collapsed:rounded-full collapsed:data-active:bg-transparent!",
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
export function NavLink({ href, title, icon, exact = false, index = 0, badge }: NavLinkProps) {
  const pathname = usePathname()

  return (
    <SidebarMenuItem
      className="duration-300 fill-mode-both motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-2"
      style={{ animationDelay: `${index * 35}ms` }}
    >
      <SidebarMenuButton
        render={<Link href={href} />}
        isActive={isNavItemActive(pathname, href, exact)}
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
