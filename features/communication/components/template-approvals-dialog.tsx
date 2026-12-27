"use client"

import { useState } from "react"
import { CircleAlertIcon, InfoIcon, Loader2Icon, PlusIcon, RefreshCwIcon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"

import { formatOwnershipModelLabel, formatProviderName } from "../channel-settings.utils"
import { getCommunicationErrorMessage } from "../errors"
import {
  useInstituteProviders,
  useManagedProviders,
} from "../hooks/use-providers"
import {
  useCreateTemplateApproval,
  useSimulateTemplateApproval,
  useTemplateApprovals,
} from "../hooks/use-templates"
import type { SafeTemplate, TemplateApproval } from "../templates.types"
import { getApprovalStatusBadge } from "../templates.utils"

const TONE_CLASSES = {
  success:
    "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800/60",
  warning:
    "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800/60",
  danger:
    "bg-red-50 text-red-700 border-red-200/70 dark:bg-red-950 dark:text-red-300 dark:border-red-800/60",
  neutral: "bg-muted text-muted-foreground border-border",
} as const

export function TemplateApprovalsDialog({
  open,
  template,
  canManage,
  canViewProviders,
  onOpenChange,
}: {
  open: boolean
  template: SafeTemplate
  canManage: boolean
  canViewProviders: boolean
  onOpenChange: (open: boolean) => void
}) {
  const approvalsQuery = useTemplateApprovals(template.id, { enabled: open })
  const managedProviders = useManagedProviders(
    template.channel !== "in_app" ? { channel: template.channel } : undefined,
    { enabled: open && canViewProviders && template.channel !== "in_app" }
  )
  const instituteProviders = useInstituteProviders(
    template.channel !== "in_app" ? { channel: template.channel } : undefined,
    { enabled: open && canViewProviders && template.channel !== "in_app" }
  )

  const createMutation = useCreateTemplateApproval()
  const simulateMutation = useSimulateTemplateApproval()

  const [providerConfigId, setProviderConfigId] = useState("")
  const [providerTemplateRef, setProviderTemplateRef] = useState("")
  const [busyApprovalId, setBusyApprovalId] = useState<string | null>(null)

  const compatibleProviders = [
    ...(managedProviders.data?.providers ?? []),
    ...(instituteProviders.data?.providers ?? []),
  ].filter(
    (entry) =>
      entry.channel === template.channel &&
      entry.status !== "disabled" &&
      entry.status !== "invalid"
  )

  const selectedProvider = compatibleProviders.find(
    (entry) => entry.id === providerConfigId
  )

  const handleCreate = async () => {
    if (!providerConfigId || createMutation.isPending) {
      return
    }
    try {
      await createMutation.mutateAsync({
        template_id: template.id,
        provider_config_id: providerConfigId,
        ...(providerTemplateRef.trim()
          ? { provider_template_ref: providerTemplateRef.trim() }
          : {}),
        is_simulated: selectedProvider?.is_simulated ?? false,
      })
      toast.success("Approval record created (not_submitted).")
      setProviderTemplateRef("")
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not create approval record."
        )
      )
    }
  }

  const handleSimulate = async (
    approval: TemplateApproval,
    outcome: "approved" | "rejected"
  ) => {
    if (busyApprovalId) {
      return
    }
    setBusyApprovalId(approval.id)
    try {
      await simulateMutation.mutateAsync({
        approvalId: approval.id,
        payload: {
          expected_version: approval.version,
          outcome,
          ...(outcome === "rejected"
            ? { rejection_reason: "Simulated rejection for local testing." }
            : {}),
        },
      })
      toast.success(`Simulated approval outcome: ${outcome}.`)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not apply simulated approval outcome."
        )
      )
    } finally {
      setBusyApprovalId(null)
    }
  }

  const approvals = approvalsQuery.data ?? []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Provider approvals: {template.name}</DialogTitle>
          <DialogDescription>
            {template.channel.toUpperCase()} · {template.language} · v
            {template.version_number}. Approvals are scoped to this exact
            template version and provider.
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <InfoIcon />
          <AlertDescription className="text-xs">
            Remote provider submission and approval sync are unavailable on the
            backend. Simulated approval outcomes are permitted outside
            production only and do not represent live provider approval.
          </AlertDescription>
        </Alert>

        {approvalsQuery.isPending ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        ) : approvalsQuery.isError ? (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription className="flex items-center justify-between gap-2">
              <span>{getCommunicationErrorMessage(approvalsQuery.error)}</span>
              <Button
                size="xs"
                variant="outline"
                onClick={() => void approvalsQuery.refetch()}
              >
                <RefreshCwIcon />
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : approvals.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            No provider approval records linked to this template version yet.
          </p>
        ) : (
          <div className="divide-y rounded-lg border">
            {approvals.map((approval) => {
              const badge = getApprovalStatusBadge(approval.approval_status)
              const isBusy = busyApprovalId === approval.id
              return (
                <div key={approval.id} className="space-y-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">
                        {formatProviderName(approval.provider)}
                      </span>
                      <Badge variant="outline" className={TONE_CLASSES[badge.tone]}>
                        {badge.label}
                      </Badge>
                      {approval.is_simulated ||
                      approval.approval_mode === "simulated" ? (
                        <Badge variant="outline" className={TONE_CLASSES.warning}>
                          Simulated
                        </Badge>
                      ) : null}
                    </div>
                    {canManage && approval.is_simulated ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => void handleSimulate(approval, "approved")}
                        >
                          Simulate approve
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          disabled={isBusy}
                          onClick={() => void handleSimulate(approval, "rejected")}
                        >
                          Simulate reject
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Ref: {approval.provider_template_ref ?? "Not assigned"} ·{" "}
                    {formatOwnershipModelLabel(approval.ownership_model)} · v
                    {approval.version}
                  </p>
                  {approval.rejection_reason ? (
                    <p className="text-xs text-destructive">
                      Reason: {approval.rejection_reason}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}

        {canManage && canViewProviders ? (
          <div className="space-y-3 border-t pt-4">
            <p className="text-sm font-medium">Add provider association</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="approval-provider">Provider</FieldLabel>
                <Select
                  value={providerConfigId}
                  onValueChange={(value) => {
                    if (value) {
                      setProviderConfigId(value)
                    }
                  }}
                >
                  <SelectTrigger id="approval-provider">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {compatibleProviders.map((entry) => (
                      <SelectItem key={entry.id} value={entry.id}>
                        {entry.account_label} ({formatProviderName(entry.provider)})
                        {entry.is_simulated ? " [Simulated]" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="approval-ref">
                  Provider template ref (optional)
                </FieldLabel>
                <Input
                  id="approval-ref"
                  value={providerTemplateRef}
                  onChange={(event) => setProviderTemplateRef(event.target.value)}
                  maxLength={160}
                  placeholder="Optional provider ID"
                />
              </Field>
            </div>
            <Button
              size="sm"
              disabled={!providerConfigId || createMutation.isPending}
              onClick={() => void handleCreate()}
            >
              {createMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <PlusIcon />
              )}
              Create association
            </Button>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
