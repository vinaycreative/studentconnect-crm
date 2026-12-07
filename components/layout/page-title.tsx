"use client"

import { usePathname } from "next/navigation"

import { findNavItem } from "@/config/navigation"

/** The current page's name, from the nav config. Fades in on each page change. */
export function PageTitle() {
  const pathname = usePathname()
  const item = findNavItem(pathname)
  if (!item) return null

  return (
    <h2
      key={pathname}
      className="truncate text-sm font-semibold duration-300 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1"
    >
      {item.title}
    </h2>
  )
}
