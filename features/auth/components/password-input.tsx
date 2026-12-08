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

import { PASSWORD_MAX_LENGTH } from "../schema"
import { authFieldClass, autofillFixClass } from "./auth-styles"

type PasswordInputProps = Omit<ComponentProps<"input">, "type">

/** Password field with a show/hide toggle. */
export function PasswordInput({ disabled, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <InputGroup
      className={cn(authFieldClass, "pr-1 has-[input:autofill]:bg-background")}
      data-disabled={disabled ? true : undefined}
    >
      <InputGroupInput
        type={visible ? "text" : "password"}
        disabled={disabled}
        maxLength={PASSWORD_MAX_LENGTH}
        className={cn("h-full rounded-l-[inherit] pl-3.5", autofillFixClass)}
        {...props}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-sm"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          disabled={disabled}
          className="size-8 rounded-md text-muted-foreground hover:text-foreground"
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
