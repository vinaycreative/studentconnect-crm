"use client"

import { useState } from "react"
import { format, isValid, parseISO } from "date-fns"
import {
  CircleAlertIcon,
  InfoIcon,
  Loader2Icon,
  RefreshCwIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
} from "lucide-react"
import { toast } from "sonner"

import { SectionCard } from "@/components/shared/section-card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import type { StudentDocument } from "@/features/students/types"

import type { ExternalCommunicationChannel } from "../channel-settings.types"
import type { CommunicationCategory } from "../communication.types"
import { getCommunicationErrorCode, getCommunicationErrorMessage } from "../errors"
import {
  useRecordStudentConsent,
  useStudentCommunicationConsent,
} from "../hooks/use-policies-consent"
import type {
  ConsentAction,
  ConsentState,
  StudentConsentContact,
} from "../policies-consent.types"

const EXTERNAL_CHANNELS: ReadonlyArray<{
  value: ExternalCommunicationChannel
  label: string
}> = [
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS" },
  { value: "whatsapp", label: "WhatsApp" },
]

// Categories permitting student and/or guardian recipients per backend policy.ts.
const RECIPIENT_CATEGORIES: ReadonlyArray<{
  value: CommunicationCategory
  label: string
  note: string
}> = [
  { value: "fees", label: "Fees & finance", note: "Student & guardian" },
  { value: "attendance", label: "Attendance", note: "Student & guardian" },
  { value: "student", label: "Students", note: "Student & guardian" },
  { value: "announcement", label: "Announcements", note: "Student only" },
  { value: "academic", label: "Academics", note: "Student only" },
  { value: "exam", label: "Examinations", note: "Student only" },
]

const STATE_META: Record<
  ConsentState,
  { label: string; className: string }
> = {
  missing: {
    label: "No consent recorded",
    className: "bg-muted text-muted-foreground border-border",
  },
  consent: {
    label: "Consent recorded",
    className:
      "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800/60",
  },
  revoke: {
    label: "Consent revoked",
    className:
      "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800/60",
  },
  opt_out: {
    label: "Opted out",
    className:
      "bg-red-50 text-red-700 border-red-200/70 dark:bg-red-950 dark:text-red-300 dark:border-red-800/60",
  },
}

function formatDate(value: string | null): string | null {
  if (!value) {
    return null
  }
  const parsed = parseISO(value)
  return isValid(parsed) ? format(parsed, "PPp") : null
}

type ConsentActionDialogState = {
  contact: StudentConsentContact
  action: ConsentAction
}

export function StudentCommunicationConsentSection({
  studentId,
  guardians,
  documents,
  canManage,
  onOpenDocumentsTab,
}: {
  studentId: string
  guardians: ReadonlyArray<{
    name: string
    relationship: string
    is_primary?: boolean
  }>
  documents: readonly StudentDocument[]
  canManage: boolean
  onOpenDocumentsTab: () => void
}) {
  const [channel, setChannel] = useState<ExternalCommunicationChannel>("sms")
  const [category, setCategory] = useState<CommunicationCategory>("fees")
  const [dialogState, setDialogState] =
    useState<ConsentActionDialogState | null>(null)
  const [evidenceDocumentId, setEvidenceDocumentId] = useState("")

  const consentQuery = useStudentCommunicationConsent(studentId, {
    channel,
    category,
  })
  const recordMutation = useRecordStudentConsent(studentId)

  const verifiedConsentDocs = documents.filter(
    (doc) =>
      doc.verification_status === "verified" &&
      doc.document_type === "communication_consent"
  )

  const getContactLabel = (contact: StudentConsentContact): string => {
    if (contact.subject_type === "student") {
      return "Student"
    }
    const slot = contact.guardian_slot
    const guardian = slot !== undefined ? guardians[slot] : undefined
    if (guardian) {
      return `${guardian.name} (${guardian.relationship}${guardian.is_primary ? " · Primary" : ""})`
    }
    return `Guardian${slot !== undefined ? ` #${slot + 1}` : ""}`
  }

  const handleConfirm = async () => {
    if (!dialogState || recordMutation.isPending) {
      return
    }
    if (dialogState.action === "consent" && !evidenceDocumentId) {
      toast.error(
        "Select a verified communication_consent document before recording consent."
      )
      return
    }

    try {
      await recordMutation.mutateAsync({
        channel,
        category,
        contact_ref: dialogState.contact.contact_ref,
        action: dialogState.action,
        ...(dialogState.action === "consent"
          ? { evidence_document_id: evidenceDocumentId }
          : {}),
      })
      toast.success(
        dialogState.action === "consent"
          ? "Consent recorded."
          : dialogState.action === "revoke"
            ? "Consent revocation recorded."
            : "Opt-out recorded."
      )
      setDialogState(null)
      setEvidenceDocumentId("")
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not update consent state.")
      )
      if (getCommunicationErrorCode(error) === "CONTACT_CHANGED") {
        void consentQuery.refetch()
      }
    }
  }

  const contacts = consentQuery.data?.contacts ?? []

  return (
    <SectionCard
      title="Communication consent"
      description="Inspect and record external-channel consent separately for this student and each guardian contact destination."
      action={
        <Button
          variant="ghost"
          size="sm"
          disabled={consentQuery.isFetching}
          onClick={() => void consentQuery.refetch()}
        >
          <RefreshCwIcon
            className={consentQuery.isFetching ? "animate-spin" : undefined}
          />
          Refresh
        </Button>
      }
    >
      <div className="space-y-4">
        <Alert>
          <InfoIcon />
          <AlertTitle>Consent boundaries &amp; backend limitations</AlertTitle>
          <AlertDescription className="text-xs">
            Student and guardian consent are isolated per contact destination,
            channel, and category. Changing a phone number or email invalidates
            prior grants. Recording consent requires a verified private{" "}
            <code>communication_consent</code> document; this does not send
            messages. Staff recipient preference overrides and consent history
            logs are not exposed by the current backend API.
          </AlertDescription>
        </Alert>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="consent-channel">Channel</FieldLabel>
            <Select
              value={channel}
              onValueChange={(value) => {
                if (
                  value === "email" ||
                  value === "sms" ||
                  value === "whatsapp"
                ) {
                  setChannel(value)
                }
              }}
            >
              <SelectTrigger id="consent-channel">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXTERNAL_CHANNELS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="consent-category">Category</FieldLabel>
            <Select
              value={category}
              onValueChange={(value) => {
                if (value) {
                  setCategory(value as CommunicationCategory)
                }
              }}
            >
              <SelectTrigger id="consent-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RECIPIENT_CATEGORIES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label} ({item.note})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>
              Enquiry, website, and communication categories target institute
              staff only.
            </FieldDescription>
          </Field>
        </div>

        {consentQuery.isPending ? (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
        ) : consentQuery.isError ? (
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertTitle>Couldn&apos;t load consent state</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>
                {getCommunicationErrorMessage(
                  consentQuery.error,
                  "Unable to load recipient consent state."
                )}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void consentQuery.refetch()}
              >
                <RefreshCwIcon />
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : contacts.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            No eligible {channel.toUpperCase()} contact destination is recorded
            for this student/category.
          </p>
        ) : (
          <div className="divide-y rounded-lg border">
            {contacts.map((contact) => {
              const meta = STATE_META[contact.state]
              const effectiveLabel = formatDate(contact.effective_at)
              return (
                <div
                  key={contact.contact_ref}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">
                        {getContactLabel(contact)}
                      </span>
                      <Badge variant="outline" className={meta.className}>
                        {meta.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Ref:{" "}
                      <span className="font-mono">
                        {contact.contact_ref.slice(0, 12)}…
                      </span>
                      {effectiveLabel
                        ? ` · Effective ${effectiveLabel}`
                        : " · No consent event recorded"}
                    </p>
                  </div>

                  {canManage ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEvidenceDocumentId(
                            verifiedConsentDocs[0]?.id ?? ""
                          )
                          setDialogState({ contact, action: "consent" })
                        }}
                      >
                        <ShieldCheckIcon />
                        Record consent
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setDialogState({ contact, action: "revoke" })
                        }
                      >
                        <ShieldOffIcon />
                        Revoke
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() =>
                          setDialogState({ contact, action: "opt_out" })
                        }
                      >
                        Opt out
                      </Button>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(dialogState)}
        onOpenChange={(open) => {
          if (!open && !recordMutation.isPending) {
            setDialogState(null)
            setEvidenceDocumentId("")
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {dialogState?.action === "consent"
                ? "Record obtained consent"
                : dialogState?.action === "revoke"
                  ? "Revoke communication consent?"
                  : "Record opt-out?"}
            </DialogTitle>
            <DialogDescription>
              {dialogState
                ? `${getContactLabel(dialogState.contact)} · ${channel.toUpperCase()} · ${category}. `
                : ""}
              {dialogState?.action === "consent"
                ? "Only record consent already obtained from the recipient with a verified private communication_consent document."
                : "Suppresses future external deliveries on this destination without deleting historical records or cancelling scheduled messages."}
            </DialogDescription>
          </DialogHeader>

          {dialogState?.action === "consent" ? (
            <div className="space-y-3">
              {verifiedConsentDocs.length === 0 ? (
                <Alert>
                  <InfoIcon />
                  <AlertDescription className="space-y-2 text-xs">
                    <span className="block">
                      No verified private{" "}
                      <code>communication_consent</code> document is registered
                      for this student yet.
                    </span>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setDialogState(null)
                        onOpenDocumentsTab()
                      }}
                    >
                      Open Documents tab
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : (
                <Field>
                  <FieldLabel htmlFor="consent-evidence-doc">
                    Verified evidence document
                  </FieldLabel>
                  <Select
                    value={evidenceDocumentId}
                    disabled={recordMutation.isPending}
                    onValueChange={(value) => {
                      if (value) {
                        setEvidenceDocumentId(value)
                      }
                    }}
                  >
                    <SelectTrigger id="consent-evidence-doc">
                      <SelectValue placeholder="Select document" />
                    </SelectTrigger>
                    <SelectContent>
                      {verifiedConsentDocs.map((doc) => (
                        <SelectItem key={doc.id} value={doc.id}>
                          {doc.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
            </div>
          ) : null}

          <DialogFooter>
            <Button
              variant="outline"
              disabled={recordMutation.isPending}
              onClick={() => {
                setDialogState(null)
                setEvidenceDocumentId("")
              }}
            >
              Cancel
            </Button>
            <Button
              variant={
                dialogState?.action === "opt_out" ? "destructive" : "default"
              }
              disabled={
                recordMutation.isPending ||
                (dialogState?.action === "consent" && !evidenceDocumentId)
              }
              onClick={() => void handleConfirm()}
            >
              {recordMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : null}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionCard>
  )
}
