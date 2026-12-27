"use client"

import { useState } from "react"
import { EyeIcon, EyeOffIcon, Loader2Icon, ShieldCheckIcon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

import { getCommunicationErrorMessage } from "../errors"
import { useReplaceProviderCredentials } from "../hooks/use-providers"
import type { SafeProviderConfig } from "../providers.types"
import {
  buildProviderCredentialsPayload,
  getProviderFormSpec,
} from "../providers.utils"

export function ProviderCredentialsDialog({
  provider,
  open,
  onOpenChange,
}: {
  provider: SafeProviderConfig | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [visibleSecrets, setVisibleSecrets] = useState<Record<string, boolean>>(
    {}
  )
  const replaceMutation = useReplaceProviderCredentials()

  const spec = provider
    ? getProviderFormSpec(provider.channel, provider.provider)
    : null

  const clear = () => {
    setValues({})
    setVisibleSecrets({})
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      clear()
    }
    onOpenChange(nextOpen)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!provider || !spec || replaceMutation.isPending) {
      return
    }

    const credentials = buildProviderCredentialsPayload(spec, values)
    const missingRequired = spec.credentialFields.filter(
      (field) => field.required && !credentials[field.key]
    )
    if (missingRequired.length > 0) {
      toast.error(
        `Required: ${missingRequired.map((field) => field.label).join(", ")}.`
      )
      return
    }

    try {
      await replaceMutation.mutateAsync({
        providerConfigId: provider.id,
        payload: {
          expected_version: provider.version,
          credentials,
        },
      })
      toast.success("Provider credentials replaced securely.")
      clear()
      onOpenChange(false)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not update provider credentials."
        )
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {provider?.credentials_configured
              ? "Replace credentials"
              : "Set credentials"}
          </DialogTitle>
          <DialogDescription>
            {provider
              ? `${provider.account_label} · Stored secrets are never shown. Submitting replaces the credentials encrypted on the backend.`
              : "Update encrypted credentials."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <Alert>
            <ShieldCheckIcon />
            <AlertDescription className="text-xs">
              Existing credentials cannot be read back. Enter the complete set
              of required credentials to save or rotate them.
            </AlertDescription>
          </Alert>

          {spec?.credentialFields.map((field) => {
            const inputId = `replace-cred-${field.key}`
            const visible = visibleSecrets[field.key] === true
            return (
              <Field key={field.key}>
                <FieldLabel htmlFor={inputId}>
                  {field.label}
                  {field.required ? " *" : ""}
                </FieldLabel>
                <div className="relative">
                  <Input
                    id={inputId}
                    type={visible ? "text" : "password"}
                    autoComplete="off"
                    required={field.required}
                    disabled={replaceMutation.isPending}
                    placeholder={field.placeholder}
                    value={values[field.key] ?? ""}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [field.key]: event.target.value,
                      }))
                    }
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleSecrets((current) => ({
                        ...current,
                        [field.key]: !visible,
                      }))
                    }
                    aria-label={`${visible ? "Hide" : "Show"} ${field.label}`}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                  >
                    {visible ? (
                      <EyeOffIcon className="size-4" />
                    ) : (
                      <EyeIcon className="size-4" />
                    )}
                  </button>
                </div>
              </Field>
            )
          })}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={replaceMutation.isPending}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={replaceMutation.isPending || !spec}>
              {replaceMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : null}
              Save credentials
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
