"use client"

import { useEffect, useRef } from "react"
import { SearchIcon, XIcon } from "lucide-react"

import { SidebarInput } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

type SidebarSearchProps = {
  value: string
  onChange: (value: string) => void
}

/** Filters the sidebar menu. Press "/" anywhere to jump to it. */
export function SidebarSearch({ value, onChange }: SidebarSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement
      const typing = target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      if (event.key === "/" && !typing) {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const hasValue = value.length > 0

  return (
    <div className="group/search relative group-data-[collapsible=icon]:hidden">
      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground transition-colors duration-200 group-focus-within/search:text-brand" />
      <SidebarInput
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => event.key === "Escape" && onChange("")}
        placeholder="Search menu..."
        aria-label="Search menu"
        className="bg-background pr-8 pl-8 shadow-xs transition-[box-shadow,border-color] duration-200 focus-visible:border-brand/50 focus-visible:ring-3 focus-visible:ring-brand/15"
      />
      {/* The "/" hint steps aside once the box is in use; a clear button takes its place. */}
      <kbd
        className={cn(
          "pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border bg-muted px-1.5 font-sans text-[10px] text-muted-foreground transition-all duration-200",
          "group-focus-within/search:scale-75 group-focus-within/search:opacity-0",
          hasValue && "scale-75 opacity-0",
        )}
      >
        /
      </kbd>
      {hasValue && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange("")
            inputRef.current?.focus()
          }}
          className="absolute top-1/2 right-1.5 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition-colors animate-in fade-in zoom-in-75 hover:bg-muted hover:text-foreground"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
    </div>
  )
}
