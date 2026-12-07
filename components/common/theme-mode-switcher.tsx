"use client"

import { useSyncExternalStore } from "react"
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const emptySubscribe = () => () => {}

const themeOptions = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: MonitorIcon },
] as const

/** Explicit Light / Dark / System mode switcher backed by `next-themes`. */
export function ThemeModeSwitcher({ className }: { className?: string }) {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false)

  const activeTheme = mounted ? (theme ?? "system") : undefined

  return (
    <div
      role="group"
      aria-label="Theme mode"
      className={cn(
        "inline-flex items-center gap-1 rounded-lg border bg-muted/60 p-1",
        className
      )}
    >
      {themeOptions.map(({ value, label, icon: Icon }) => {
        const isActive = activeTheme === value
        return (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={isActive ? "default" : "ghost"}
            aria-pressed={isActive}
            onClick={() => setTheme(value)}
            className="gap-1.5"
          >
            <Icon className="size-3.5" />
            <span>{label}</span>
          </Button>
        )
      })}
      {mounted && resolvedTheme && (
        <span className="sr-only">Active resolved theme: {resolvedTheme}</span>
      )}
    </div>
  )
}
