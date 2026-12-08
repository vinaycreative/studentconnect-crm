"use client"

import { CheckIcon } from "lucide-react"

import { cn } from "@/lib/utils"

import { passwordRules } from "../schema"

type PasswordRulesChecklistProps = {
  id?: string
  password: string
  isSubmitted: boolean
}

export function PasswordRulesChecklist({
  id = "password-rules",
  password,
  isSubmitted,
}: PasswordRulesChecklistProps) {
  return (
    <ul
      id={id}
      className="grid grid-cols-1 gap-x-4 gap-y-1.5 pt-1 sm:grid-cols-2"
    >
      {passwordRules.map((rule) => {
        const met = rule.test(password)
        return (
          <li
            key={rule.id}
            className={cn(
              "flex items-center gap-1.5 text-xs transition-colors",
              met
                ? "text-foreground"
                : isSubmitted
                  ? "text-destructive"
                  : "text-muted-foreground"
            )}
          >
            <span
              aria-hidden
              className={cn(
                "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                met
                  ? "border-brand bg-brand text-brand-foreground"
                  : isSubmitted
                    ? "border-destructive/60"
                    : "border-border"
              )}
            >
              {met ? <CheckIcon className="size-2.5" strokeWidth={3} /> : null}
            </span>
            {rule.label}
            <span className="sr-only">{met ? "(met)" : "(not met)"}</span>
          </li>
        )
      })}
    </ul>
  )
}
