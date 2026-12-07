"use client"

import { useState, type ComponentProps } from "react"
import { EyeIcon, EyeOffIcon } from "lucide-react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { cn } from "@/lib/utils"

import { autofillFixClass, pillFieldClass } from "./auth-styles"

type PasswordInputProps = Omit<ComponentProps<"input">, "type">

/** Pill-shaped password field with a show/hide toggle. */
export function PasswordInput({ disabled, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <InputGroup
      className={cn(pillFieldClass, "pr-1.5 has-[input:autofill]:bg-background")}
      data-disabled={disabled ? true : undefined}
    >
      <InputGroupInput
        type={visible ? "text" : "password"}
        disabled={disabled}
        className={cn("h-full rounded-l-full px-5", autofillFixClass)}
        {...props}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-sm"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          disabled={disabled}
          className="size-9 rounded-full text-muted-foreground hover:text-foreground"
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
