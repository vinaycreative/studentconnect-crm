"use client"

import Link from "next/link"
import { BellIcon, MessageSquareTextIcon, WalletIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Notification } from "@/lib/data/notifications"
import { cn } from "@/lib/utils"

const kindStyles = {
  enquiry: { icon: MessageSquareTextIcon, tile: "bg-brand/15 text-brand" },
  overdue: { icon: WalletIcon, tile: "bg-destructive/10 text-destructive" },
} as const

/** Bell in the header; a pulsing dot shows when something needs attention. */
export function NotificationsMenu({ notifications }: { notifications: Notification[] }) {
  const count = notifications.length

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="group/bell relative"
            aria-label={count ? `Notifications, ${count} new` : "Notifications"}
          />
        }
      >
        <BellIcon className="transition-transform duration-300 group-hover/bell:-rotate-12 group-aria-expanded/bell:-rotate-12" />
        {count > 0 && (
          <span className="absolute top-2 right-2 flex size-2">
            <span className="absolute inline-flex size-full rounded-full bg-destructive opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex size-2 rounded-full bg-destructive ring-2 ring-background" />
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-80 rounded-xl p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between py-2">
            <span className="text-sm font-semibold text-foreground">Notifications</span>
            {count > 0 && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {count} new
              </span>
            )}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {count === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
        ) : (
          <DropdownMenuGroup>
            {notifications.map(({ id, kind, title, description, href }) => {
              const { icon: Icon, tile } = kindStyles[kind]
              return (
                <DropdownMenuItem key={id} render={<Link href={href} />} className="items-start gap-3 rounded-lg p-2.5">
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", tile)}>
                    <Icon className="size-4" />
                  </span>
                  <span className="grid min-w-0 gap-0.5">
                    <span className="truncate text-sm font-medium">{title}</span>
                    <span className="truncate text-xs text-muted-foreground">{description}</span>
                  </span>
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
