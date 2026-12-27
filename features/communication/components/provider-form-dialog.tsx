"use client"

import { useState } from "react"
import { EyeIcon, EyeOffIcon, InfoIcon, Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type { ExternalCommunicationChannel } from "../channel-settings.types"
import { getCommunicationErrorMessage } from "../errors"
import {
  useCreateInstituteProvider,
  useUpdateInstituteProvider,
} from "../hooks/use-providers"
import type {
  CommunicationProviderId,
  SafeProviderConfig,
} from "../providers.types"
import {
  buildProviderConfigPayload,
  buildProviderCredentialsPayload,
  getProviderFormSpec,
  getProviderFormSpecsForChannel,
  type ProviderFormSpec,
} from "../providers.utils"

function initialConfigValues(
  spec: ProviderFormSpec,
  existing?: SafeProviderConfig | null
): Record<string, string | boolean> {
  const values: Record<string, string | boolean> = {}
  for (const field of spec.configFields) {
    const existingValue = existing?.config[field.key]
    if (field.type === "boolean") {
      values[field.key] =
        typeof existingValue === "boolean"
          ? existingValue
          : Boolean(field.defaultValue)
    } else if (existingValue !== undefined && existingValue !== null) {
      values[field.key] = String(existingValue)
    } else if (field.defaultValue !== undefined) {
      values[field.key] = String(field.defaultValue)
    } else {
      values[field.key] = ""
    }
  }
  return values
}

export function ProviderFormDialog({
  open,
  channel,
  existing,
  onOpenChange,
}: {
  open: boolean
  channel: ExternalCommunicationChannel
  existing?: SafeProviderConfig | null
  onOpenChange: (open: boolean) => void
}) {
  const isEdit = Boolean(existing)
  const specs = getProviderFormSpecsForChannel(channel)
  const defaultProvider = existing?.provider ?? specs[0]?.provider ?? "resend"

  const [provider, setProvider] =
    useState<CommunicationProviderId>(defaultProvider)
  const activeSpec =
    getProviderFormSpec(channel, provider) ?? specs[0] ?? null

  const [accountLabel, setAccountLabel] = useState(
    existing?.account_label ?? ""
  )
  const [providerAccountId, setProviderAccountId] = useState(
    existing?.provider_account_id ?? ""
  )
  const [isSimulated, setIsSimulated] = useState(
    existing?.is_simulated ?? false
  )
  const [configValues, setConfigValues] = useState<
    Record<string, string | boolean>
  >(() => (activeSpec ? initialConfigValues(activeSpec, existing) : {}))
  const [credentialValues, setCredentialValues] = useState<
    Record<string, string>
  >({})
  const [visibleSecrets, setVisibleSecrets] = useState<Record<string, boolean>>(
    {}
  )

  const createMutation = useCreateInstituteProvider()
  const updateMutation = useUpdateInstituteProvider()
  const isPending = createMutation.isPending || updateMutation.isPending

  const clearSecrets = () => {
    setCredentialValues({})
    setVisibleSecrets({})
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      clearSecrets()
    }
    onOpenChange(nextOpen)
  }

  const handleProviderChange = (nextProvider: CommunicationProviderId) => {
    const nextSpec = getProviderFormSpec(channel, nextProvider)
    setProvider(nextProvider)
    setConfigValues(nextSpec ? initialConfigValues(nextSpec) : {})
    clearSecrets()
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!activeSpec || isPending) {
      return
    }

    const trimmedLabel = accountLabel.trim()
    if (!trimmedLabel) {
      toast.error("Account label is required.")
      return
    }

    const configPayload = buildProviderConfigPayload(activeSpec, configValues)

    try {
      if (isEdit && existing) {
        await updateMutation.mutateAsync({
          providerConfigId: existing.id,
          payload: {
            expected_version: existing.version,
            account_label: trimmedLabel,
            config: configPayload,
          },
        })
        toast.success("Provider configuration updated.")
      } else {
        const trimmedAccountId = providerAccountId.trim()
        if (!trimmedAccountId) {
          toast.error("Provider account ID is required.")
          return
        }
        const credsPayload = buildProviderCredentialsPayload(
          activeSpec,
          credentialValues
        )
        await createMutation.mutateAsync({
          channel,
          provider: activeSpec.provider,
          account_label: trimmedLabel,
          provider_account_id: trimmedAccountId,
          is_simulated: isSimulated,
          config: configPayload,
          ...(Object.keys(credsPayload).length > 0
            ? { credentials: credsPayload }
            : {}),
        })
        toast.success("Institute provider configuration created as draft.")
      }
      clearSecrets()
      onOpenChange(false)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not save provider configuration."
        )
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit
              ? `Edit ${activeSpec?.label ?? provider} configuration`
              : `Add institute-owned ${channel.toUpperCase()} provider`}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update non-secret configuration fields. Stored credentials remain unchanged unless replaced separately."
              : "Creates a draft institute-owned provider configuration. Saving does not enable live external delivery."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          {!isEdit && specs.length > 1 ? (
            <Field>
              <FieldLabel>Provider</FieldLabel>
              <Select
                value={provider}
                disabled={isPending}
                onValueChange={(value) => {
                  if (value) {
                    handleProviderChange(value as CommunicationProviderId)
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {specs.map((spec) => (
                    <SelectItem key={spec.provider} value={spec.provider}>
                      {spec.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}

          <Field>
            <FieldLabel htmlFor="provider-account-label">Account label</FieldLabel>
            <Input
              id="provider-account-label"
              value={accountLabel}
              onChange={(event) => setAccountLabel(event.target.value)}
              maxLength={120}
              required
              disabled={isPending}
              placeholder="e.g. Primary Institute Email"
            />
          </Field>

          {!isEdit ? (
            <>
              <Field>
                <FieldLabel htmlFor="provider-account-id">
                  Provider account ID
                </FieldLabel>
                <Input
                  id="provider-account-id"
                  value={providerAccountId}
                  onChange={(event) => setProviderAccountId(event.target.value)}
                  maxLength={160}
                  required
                  disabled={isPending}
                  placeholder="Unique identifier for this account"
                />
                <FieldDescription>
                  Must be unique for this institute, channel, and provider.
                </FieldDescription>
              </Field>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm">
                <Checkbox
                  checked={isSimulated}
                  disabled={isPending}
                  onCheckedChange={(checked) => setIsSimulated(checked === true)}
                />
                <span className="space-y-0.5">
                  <span className="block font-medium">
                    Simulation mode (non-production only)
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Marks this configuration as simulated for local testing.
                    Never sends external messages.
                  </span>
                </span>
              </label>
            </>
          ) : null}

          {activeSpec ? (
            <div className="space-y-3 border-t pt-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Provider configuration
              </p>
              {activeSpec.configFields.map((field) => {
                const inputId = `provider-cfg-${field.key}`
                if (field.type === "boolean") {
                  return (
                    <label
                      key={field.key}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <Checkbox
                        checked={configValues[field.key] === true}
                        disabled={isPending}
                        onCheckedChange={(checked) =>
                          setConfigValues((current) => ({
                            ...current,
                            [field.key]: checked === true,
                          }))
                        }
                      />
                      <span>{field.label}</span>
                    </label>
                  )
                }

                if (field.type === "select" && field.options) {
                  return (
                    <Field key={field.key}>
                      <FieldLabel htmlFor={inputId}>{field.label}</FieldLabel>
                      <Select
                        value={String(
                          configValues[field.key] ?? field.defaultValue ?? ""
                        )}
                        disabled={isPending}
                        onValueChange={(value) =>
                          setConfigValues((current) => ({
                            ...current,
                            [field.key]: value ?? "",
                          }))
                        }
                      >
                        <SelectTrigger id={inputId}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {field.options.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )
                }

                return (
                  <Field key={field.key}>
                    <FieldLabel htmlFor={inputId}>
                      {field.label}
                      {field.required ? " *" : ""}
                    </FieldLabel>
                    <Input
                      id={inputId}
                      type={field.type === "number" ? "number" : "text"}
                      required={field.required}
                      disabled={isPending}
                      placeholder={field.placeholder}
                      value={String(configValues[field.key] ?? "")}
                      onChange={(event) =>
                        setConfigValues((current) => ({
                          ...current,
                          [field.key]: event.target.value,
                        }))
                      }
                    />
                    {field.description ? (
                      <FieldDescription>{field.description}</FieldDescription>
                    ) : null}
                  </Field>
                )
              })}
            </div>
          ) : null}

          {!isEdit && activeSpec ? (
            <div className="space-y-3 border-t pt-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Initial credentials (optional)
              </p>
              <Alert>
                <InfoIcon />
                <AlertDescription className="text-xs">
                  Credentials are encrypted by the backend and never returned or
                  stored in the browser. You can also add or replace them later.
                </AlertDescription>
              </Alert>
              {activeSpec.credentialFields.map((field) => {
                const inputId = `provider-cred-${field.key}`
                const visible = visibleSecrets[field.key] === true
                return (
                  <Field key={field.key}>
                    <FieldLabel htmlFor={inputId}>{field.label}</FieldLabel>
                    <div className="relative">
                      <Input
                        id={inputId}
                        type={visible ? "text" : "password"}
                        autoComplete="off"
                        disabled={isPending}
                        placeholder={field.placeholder}
                        value={credentialValues[field.key] ?? ""}
                        onChange={(event) =>
                          setCredentialValues((current) => ({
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
            </div>
          ) : null}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2Icon className="animate-spin" /> : null}
              {isEdit ? "Save changes" : "Create draft"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
