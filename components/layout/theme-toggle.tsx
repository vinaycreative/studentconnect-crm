"use client"

import type { MouseEvent } from "react"
import { flushSync } from "react-dom"
import { MoonIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"

/**
 * One click flips light/dark. The new theme grows out of the button as a
 * circle (View Transitions API). Until the first click the app follows the
 * system setting.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()

  function toggleTheme(event: MouseEvent<HTMLButtonElement>) {
    const next = resolvedTheme === "dark" ? "light" : "dark"
    const apply = () => {
      flushSync(() => setTheme(next))
      // Make sure <html> already has the new class when the browser takes
      // its "after" snapshot.
      document.documentElement.classList.toggle("dark", next === "dark")
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!document.startViewTransition || reduceMotion) {
      apply()
      return
    }

    // Grow from the button's centre until the circle covers the far corner.
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
    const x = left + width / 2
    const y = top + height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))

    document.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 500, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
      )
    })
  }

  return (
    <Button variant="ghost" size="icon" aria-label="Toggle theme" onClick={toggleTheme}>
      {/* CSS picks the icon, so the server and client render the same markup. */}
      <SunIcon className="dark:hidden" />
      <MoonIcon className="hidden dark:block" />
    </Button>
  )
}
