"use client"

import { PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useAuthorization, type AccessRequirement } from "@/features/institutes"

type AddButtonProps = {
  label: string
  permission?: string
  anyPermissions?: readonly string[]
  allPermissions?: readonly string[]
  ownerOnly?: boolean
}

/**
 * The primary "Add …" button in page headers.
 * Denied by default while authorization is loading or when lacking required permissions.
 */
export function AddButton({
  label,
  permission,
  anyPermissions,
  allPermissions,
  ownerOnly,
}: AddButtonProps) {
  const { isReady, canAccess } = useAuthorization()

  if (!isReady) {
    return null
  }

  const requirement: AccessRequirement = {
    anyPermissions: permission ? [permission] : anyPermissions,
    allPermissions,
    ownerOnly,
  }

  if (!canAccess(requirement)) {
    return null
  }

  return (
    <Button>
      <PlusIcon data-icon="inline-start" />
      {label}
    </Button>
  )
}
