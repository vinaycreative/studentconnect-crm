"use client"

import type { ComponentProps, ReactNode } from "react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { cn } from "@/lib/utils"

import {
  MOBILE_COUNTRY_CODE,
  MOBILE_NUMBER_LENGTH,
  sanitizeMobileDigits,
} from "../schema"
import { authFieldClass, autofillFixClass } from "./auth-styles"

type PhoneInputProps = Omit<
  ComponentProps<"input">,
  "type" | "value" | "onChange" | "maxLength" | "inputMode"
> & {
  /** The 10 local digits (no country code). */
  value: string
  onValueChange: (digits: string) => void
  /** Optional control rendered at the end of the field (e.g. a mode switch). */
  endAddon?: ReactNode
}

/**
 * Indian mobile number field: fixed `+91` prefix, digits only, 10-digit cap.
 * Anything that isn't a digit is stripped as it is typed, and pasted numbers like
 * "+91 98765 43210" are reduced to their 10 digits.
 */
export function PhoneInput({
  value,
  onValueChange,
  endAddon,
  disabled,
  className,
  ...props
}: PhoneInputProps) {
  return (
    <InputGroup
      className={cn(authFieldClass, endAddon && "pr-1", className)}
      data-disabled={disabled ? true : undefined}
    >
      <InputGroupAddon className="pl-3.5 text-sm font-normal text-foreground tabular-nums">
        {MOBILE_COUNTRY_CODE}
        <span aria-hidden className="ml-1 h-5 w-px bg-border" />
      </InputGroupAddon>
      <InputGroupInput
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        pattern="[0-9]*"
        maxLength={MOBILE_NUMBER_LENGTH}
        disabled={disabled}
        value={value}
        className={cn("h-full tabular-nums", autofillFixClass)}
        onChange={(event) =>
          onValueChange(sanitizeMobileDigits(event.target.value))
        }
        onPaste={(event) => {
          // maxLength would cut "+91 98765 43210" before it is sanitized.
          event.preventDefault()
          onValueChange(
            sanitizeMobileDigits(event.clipboardData.getData("text"))
          )
        }}
        {...props}
      />
      {endAddon ? (
        <InputGroupAddon align="inline-end">{endAddon}</InputGroupAddon>
      ) : null}
    </InputGroup>
  )
}
