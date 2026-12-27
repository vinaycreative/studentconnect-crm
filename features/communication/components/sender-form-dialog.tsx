"use client"

import { useState } from "react"
import { InfoIcon, Loader2Icon } from "lucide-react"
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
import { formatOwnershipModelLabel, formatProviderName } from "../channel-settings.utils"
import { getCommunicationErrorMessage } from "../errors"
import {
  useCreateSenderIdentity,
  useUpdateSenderIdentity,
} from "../hooks/use-senders"
import type { SafeProviderConfig } from "../providers.types"
import type { SafeSenderIdentity, SenderIdentityType } from "../senders.types"
import { getIdentityTypesForChannel } from "../senders.utils"

export function SenderFormDialog({
  open,
  providers,
  existing,
  defaultChannel,
  onOpenChange,
}: {
  open: boolean
  providers: readonly SafeProviderConfig[]
  existing?: SafeSenderIdentity | null
  defaultChannel?: ExternalCommunicationChannel
  onOpenChange: (open: boolean) => void
}) {
  const isEdit = Boolean(existing)
  const compatibleProviders = providers.filter(
    (entry) => entry.status !== "disabled" && entry.status !== "invalid"
  )

  const initialProvider =
    (existing
      ? providers.find((entry) => entry.id === existing.provider_config_id)
      : defaultChannel
        ? compatibleProviders.find((entry) => entry.channel === defaultChannel)
        : compatibleProviders[0]) ??
    compatibleProviders[0] ??
    null

  const [providerConfigId, setProviderConfigId] = useState(
    existing?.provider_config_id ?? initialProvider?.id ?? ""
  )
  const selectedProvider =
    providers.find((entry) => entry.id === providerConfigId) ?? null
  const channel: ExternalCommunicationChannel =
    selectedProvider?.channel ?? existing?.channel ?? defaultChannel ?? "email"
  const identityTypes = getIdentityTypesForChannel(channel)

  const [identityType, setIdentityType] = useState<SenderIdentityType>(
    existing?.identity_type ?? identityTypes[0]?.value ?? "email_address"
  )
  const [displayName, setDisplayName] = useState(existing?.display_name ?? "")
  const [senderValue, setSenderValue] = useState(existing?.sender_value ?? "")
  const [replyToEmail, setReplyToEmail] = useState(
    existing?.reply_to_email ?? ""
  )
  const [providerIdentityRef, setProviderIdentityRef] = useState(
    existing?.provider_identity_ref ?? ""
  )

  const createMutation = useCreateSenderIdentity()
  const updateMutation = useUpdateSenderIdentity()
  const isPending = createMutation.isPending || updateMutation.isPending

  const handleProviderChange = (nextId: string) => {
    setProviderConfigId(nextId)
    const nextProvider = providers.find((entry) => entry.id === nextId)
    if (nextProvider) {
      const nextTypes = getIdentityTypesForChannel(nextProvider.channel)
      if (!nextTypes.some((item) => item.value === identityType)) {
        setIdentityType(nextTypes[0]?.value ?? "email_address")
      }
      if (nextProvider.channel !== "email") {
        setReplyToEmail("")
      }
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isPending) {
      return
    }
    if (!providerConfigId) {
      toast.error("Select a compatible provider configuration.")
      return
    }

    const trimmedName = displayName.trim()
    const trimmedValue = senderValue.trim()
    const trimmedReplyTo = replyToEmail.trim()
    const trimmedRef = providerIdentityRef.trim()

    if (!trimmedName || !trimmedValue) {
      toast.error("Display name and sender value are required.")
      return
    }

    try {
      if (isEdit && existing) {
        await updateMutation.mutateAsync({
          senderId: existing.id,
          payload: {
            expected_version: existing.version,
            display_name: trimmedName,
            sender_value: trimmedValue,
            provider_config_id: providerConfigId,
            ...(channel === "email"
              ? { reply_to_email: trimmedReplyTo || null }
              : {}),
            provider_identity_ref: trimmedRef || null,
          },
        })
        toast.success("Sender identity updated.")
      } else {
        await createMutation.mutateAsync({
          provider_config_id: providerConfigId,
          identity_type: identityType,
          display_name: trimmedName,
          sender_value: trimmedValue,
          ...(channel === "email" && trimmedReplyTo
            ? { reply_to_email: trimmedReplyTo }
            : {}),
          ...(trimmedRef ? { provider_identity_ref: trimmedRef } : {}),
          is_simulated: selectedProvider?.is_simulated ?? false,
        })
        toast.success("Sender identity created as unverified/inactive.")
      }
      onOpenChange(false)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not save sender identity."
        )
      )
    }
  }

  const senderValueMeta =
    identityType === "email_address"
      ? { label: "Sender email address", placeholder: "notifications@example.com" }
      : identityType === "email_domain"
        ? { label: "Sender domain", placeholder: "mail.example.com" }
        : identityType === "sms_sender_id"
          ? {
              label: "SMS sender ID / header",
              placeholder: "STCNCT (3–20 alphanumeric chars)",
            }
          : {
              label: "WhatsApp phone number (E.164)",
              placeholder: "+919876543210",
            }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit sender identity" : "Add sender identity"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Changing verification-sensitive fields invalidates existing verification and requires re-verification."
              : "Creates an unverified, inactive sender identity linked to a compatible provider."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <Field>
            <FieldLabel htmlFor="sender-provider">Provider configuration</FieldLabel>
            <Select
              value={providerConfigId}
              disabled={isPending || compatibleProviders.length === 0}
              onValueChange={(value) => {
                if (value) {
                  handleProviderChange(value)
                }
              }}
            >
              <SelectTrigger id="sender-provider">
                <SelectValue placeholder="Select a provider" />
              </SelectTrigger>
              <SelectContent>
                {compatibleProviders.map((entry) => (
                  <SelectItem key={entry.id} value={entry.id}>
                    {entry.account_label} · {entry.channel.toUpperCase()} (
                    {formatProviderName(entry.provider)},{" "}
                    {formatOwnershipModelLabel(entry.ownership_model)})
                    {entry.is_simulated ? " [Simulated]" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          {!isEdit ? (
            <Field>
              <FieldLabel htmlFor="sender-identity-type">Identity type</FieldLabel>
              <Select
                value={identityType}
                disabled={isPending || identityTypes.length === 1}
                onValueChange={(value) => {
                  if (value) {
                    setIdentityType(value as SenderIdentityType)
                  }
                }}
              >
                <SelectTrigger id="sender-identity-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {identityTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}

          <Field>
            <FieldLabel htmlFor="sender-display-name">Display name</FieldLabel>
            <Input
              id="sender-display-name"
              required
              maxLength={120}
              disabled={isPending}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="e.g. Bright Academy"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="sender-value">{senderValueMeta.label}</FieldLabel>
            <Input
              id="sender-value"
              required
              maxLength={320}
              disabled={isPending}
              value={senderValue}
              onChange={(event) => setSenderValue(event.target.value)}
              placeholder={senderValueMeta.placeholder}
            />
            {channel === "sms" ? (
              <FieldDescription>
                MSG91 headers are normalized to uppercase. Creating a sender ID
                does not register it with DLT authorities.
              </FieldDescription>
            ) : channel === "whatsapp" ? (
              <FieldDescription>
                Must be in E.164 format. Creating a number does not perform Meta
                onboarding or verification.
              </FieldDescription>
            ) : null}
          </Field>

          {channel === "email" ? (
            <Field>
              <FieldLabel htmlFor="sender-reply-to">
                Reply-to email (optional)
              </FieldLabel>
              <Input
                id="sender-reply-to"
                type="email"
                maxLength={320}
                disabled={isPending}
                value={replyToEmail}
                onChange={(event) => setReplyToEmail(event.target.value)}
                placeholder="support@example.com"
              />
            </Field>
          ) : null}

          <Field>
            <FieldLabel htmlFor="sender-provider-ref">
              {channel === "whatsapp" && selectedProvider?.provider === "meta_cloud"
                ? "Meta phone number ID (optional)"
                : "Provider identity reference (optional)"}
            </FieldLabel>
            <Input
              id="sender-provider-ref"
              maxLength={255}
              disabled={isPending}
              value={providerIdentityRef}
              onChange={(event) => setProviderIdentityRef(event.target.value)}
              placeholder={
                channel === "whatsapp" &&
                selectedProvider?.provider === "meta_cloud"
                  ? "Distinct from WABA ID and E.164 display number"
                  : "Optional external identifier"
              }
            />
          </Field>

          {selectedProvider?.is_simulated ? (
            <Alert>
              <InfoIcon />
              <AlertDescription className="text-xs">
                The selected provider is in simulation mode, so this sender
                identity will also be marked simulated and will not send real
                external messages.
              </AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending || compatibleProviders.length === 0}
            >
              {isPending ? <Loader2Icon className="animate-spin" /> : null}
              {isEdit ? "Save changes" : "Create sender identity"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
