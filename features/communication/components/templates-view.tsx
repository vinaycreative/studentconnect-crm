"use client"

import { useState } from "react"
import Link from "next/link"
import { format, isValid, parseISO } from "date-fns"
import {
  ArchiveIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  CopyIcon,
  EyeIcon,
  GitBranchPlusIcon,
  InfoIcon,
  Loader2Icon,
  PencilIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ResourceQuotaBadge } from "@/features/subscriptions"
import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"
import { cn } from "@/lib/utils"

import type { CommunicationChannel } from "../communication.types"
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_ROUTES,
} from "../constants"
import { getCommunicationErrorCode, getCommunicationErrorMessage } from "../errors"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import {
  useActivateTemplate,
  useArchiveTemplate,
  useRestoreDefaultTemplate,
  useTemplateVariables,
  useTemplatesList,
} from "../hooks/use-templates"
import { TEMPLATE_CATEGORIES, TEMPLATE_STATUSES } from "../templates.schema"
import type {
  SafeTemplate,
  TemplateCategory,
  TemplateStatus,
} from "../templates.types"
import { getTemplateStatusBadge } from "../templates.utils"
import { TemplateApprovalsDialog } from "./template-approvals-dialog"
import {
  TemplateEditorDialog,
  type TemplateEditorMode,
} from "./template-editor-dialog"
import { TemplatePreviewDialog } from "./template-preview-dialog"

const PAGE_LIMIT = 20

const TONE_CLASSES = {
  success:
    "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800/60",
  warning:
    "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800/60",
  danger:
    "bg-red-50 text-red-700 border-red-200/70 dark:bg-red-950 dark:text-red-300 dark:border-red-800/60",
  neutral: "bg-muted text-muted-foreground border-border",
} as const

type ConfirmAction =
  | { kind: "activate"; template: SafeTemplate }
  | { kind: "archive"; template: SafeTemplate }
  | { kind: "restore"; template: SafeTemplate }

function formatDate(value: string): string | null {
  const parsed = parseISO(value)
  return isValid(parsed) ? format(parsed, "PP") : null
}

export function TemplatesView() {
  const { activeInstitute } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isError: isAuthError,
    error: authError,
    refetchAuthorization,
  } = useCommunicationAccess(COMMUNICATION_ROUTES.templates)

  const canManage =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.templatesManage)
  const canViewProviders =
    authorization.isReady &&
    authorization.hasAnyPermission([
      COMMUNICATION_PERMISSIONS.providersRead,
      COMMUNICATION_PERMISSIONS.providersManage,
    ])

  const [ownershipTab, setOwnershipTab] = useState<"all" | "system" | "institute">("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [channel, setChannel] = useState<CommunicationChannel | "all">("all")
  const [category, setCategory] = useState<TemplateCategory | "all">("all")
  const [status, setStatus] = useState<TemplateStatus | "all">("all")
  const [offset, setOffset] = useState(0)

  const [editorState, setEditorState] = useState<{
    mode: TemplateEditorMode
    template: SafeTemplate
  } | null>(null)
  const [previewTarget, setPreviewTarget] = useState<SafeTemplate | null>(null)
  const [approvalsTarget, setApprovalsTarget] = useState<SafeTemplate | null>(
    null
  )
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)

  const templatesQuery = useTemplatesList(
    {
      channel: channel === "all" ? undefined : channel,
      category: category === "all" ? undefined : category,
      status: status === "all" ? undefined : status,
      limit: PAGE_LIMIT,
      offset,
    },
    { enabled: hasPermissionAccess }
  )
  const variablesQuery = useTemplateVariables({ enabled: hasPermissionAccess })

  const activateMutation = useActivateTemplate()
  const archiveMutation = useArchiveTemplate()
  const restoreMutation = useRestoreDefaultTemplate()

  if (authorization.isLoading || (!authorization.isReady && !isAuthError)) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading templates">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-12 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (isAuthError) {
    return (
      <Alert
        variant="destructive"
        className="border-destructive/30 bg-destructive/5"
      >
        <CircleAlertIcon />
        <AlertTitle>Couldn&apos;t verify permissions</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>
            {authError instanceof Error && authError.message
              ? authError.message
              : "Unable to verify your permissions for this institute."}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetchAuthorization()}
          >
            <RefreshCwIcon />
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (!hasPermissionAccess) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShieldAlertIcon className="size-6" />
          </div>
          <div className="max-w-md space-y-1">
            <h2 className="text-base font-semibold">Access restricted</h2>
            <p className="text-sm text-muted-foreground">
              You don&apos;t have permission to view communication templates in{" "}
              {activeInstitute?.name ?? "this institute"}.
            </p>
          </div>
          <Button nativeButton={false}
            variant="outline"
            size="sm"
            render={<Link href="/dashboard" />}
          >
            Return to Dashboard
          </Button>
        </CardContent>
      </Card>
    )
  }

  const templates = templatesQuery.data?.templates ?? []
  const pagination = templatesQuery.data?.pagination
  const variables = variablesQuery.data ?? []

  const needle = searchQuery.trim().toLowerCase()
  const filteredTemplates = templates.filter((tpl) => {
    if (ownershipTab !== "all" && tpl.ownership_model !== ownershipTab) {
      return false
    }
    if (needle.length > 0) {
      return `${tpl.name} ${tpl.template_key} ${tpl.category} ${tpl.channel}`
        .toLowerCase()
        .includes(needle)
    }
    return true
  })

  const isConfirmPending =
    activateMutation.isPending ||
    archiveMutation.isPending ||
    restoreMutation.isPending

  const handleConfirm = async () => {
    if (!confirmAction) {
      return
    }
    try {
      if (confirmAction.kind === "activate") {
        await activateMutation.mutateAsync({
          templateId: confirmAction.template.id,
          expectedRevision: confirmAction.template.revision,
        })
        toast.success(`${confirmAction.template.name} activated.`)
      } else if (confirmAction.kind === "archive") {
        await archiveMutation.mutateAsync(confirmAction.template.id)
        toast.success(`${confirmAction.template.name} archived.`)
      } else {
        await restoreMutation.mutateAsync({
          template_key: confirmAction.template.template_key,
          channel: confirmAction.template.channel,
          language: confirmAction.template.language,
        })
        toast.success("Restored system default template.")
      }
      setConfirmAction(null)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Template action failed.")
      )
      if (getCommunicationErrorCode(error) === "VERSION_CONFLICT") {
        void templatesQuery.refetch()
      }
    }
  }

  const rangeStart = pagination && pagination.total > 0 ? pagination.offset + 1 : 0
  const rangeEnd = pagination ? pagination.offset + templates.length : 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Templates"
        description="Browse system templates, customize institute overrides, preview sample output, and track provider approval status."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ResourceQuotaBadge featureKey="communication.templates.limit" label="Templates" />
            <Button
              variant="ghost"
              size="sm"
              disabled={templatesQuery.isFetching}
              onClick={() => void templatesQuery.refetch()}
            >
              <RefreshCwIcon
                className={templatesQuery.isFetching ? "animate-spin" : undefined}
              />
              Refresh
            </Button>
          </div>
        }
      />

      {isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription inactive</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to modify templates or
              approval records.
            </span>
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              render={<Link href="/settings/subscription" />}
            >
              View subscription
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <Alert>
        <InfoIcon />
        <AlertTitle>System templates &amp; approval workflow</AlertTitle>
        <AlertDescription>
          Institutes customize platform-provided system templates rather than
          creating blank templates from scratch. Activated versions are
          immutable, and creating a new version never inherits prior provider
          approvals. External approval sync is simulated-only outside
          production.
        </AlertDescription>
      </Alert>

      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Template ownership"
          className="flex items-center gap-5 overflow-x-auto border-b"
        >
          {(
            [
              { id: "all", label: "All templates" },
              { id: "system", label: "System templates" },
              { id: "institute", label: "My templates" },
            ] as const
          ).map((tab) => {
            const active = ownershipTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setOwnershipTab(tab.id)}
                className={cn(
                  "-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-52 flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search templates…"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>

          <Select
            value={channel}
            onValueChange={(value) => {
              if (value) {
                setChannel(value as CommunicationChannel | "all")
                setOffset(0)
              }
            }}
          >
            <SelectTrigger className="w-40" aria-label="Filter by channel">
              <SelectValue placeholder="All channels" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All channels</SelectItem>
              {COMMUNICATION_CHANNELS.map((item) => (
                <SelectItem key={item} value={item}>
                  {item.toUpperCase().replace("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={category}
            onValueChange={(value) => {
              if (value) {
                setCategory(value as TemplateCategory | "all")
                setOffset(0)
              }
            }}
          >
            <SelectTrigger className="w-44" aria-label="Filter by category">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {TEMPLATE_CATEGORIES.map((item) => (
                <SelectItem key={item} value={item}>
                  {item.charAt(0).toUpperCase() + item.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={status}
            onValueChange={(value) => {
              if (value) {
                setStatus(value as TemplateStatus | "all")
                setOffset(0)
              }
            }}
          >
            <SelectTrigger className="w-36" aria-label="Filter by status">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {TEMPLATE_STATUSES.map((item) => (
                <SelectItem key={item} value={item}>
                  {item.charAt(0).toUpperCase() + item.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {templatesQuery.isPending ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : templatesQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load templates</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{getCommunicationErrorMessage(templatesQuery.error)}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void templatesQuery.refetch()}
            >
              <RefreshCwIcon />
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : filteredTemplates.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <CardTitle className="text-base">No templates found</CardTitle>
            <CardDescription>
              {ownershipTab === "institute"
                ? "No customized institute templates yet. Customize any system template to create an override."
                : "No communication templates match your current filters."}
            </CardDescription>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden py-0">
          <div className="divide-y">
            {filteredTemplates.map((tpl) => {
              const badge = getTemplateStatusBadge(tpl.status)
              const isSystem = tpl.ownership_model === "system"
              const isExternal = tpl.channel !== "in_app"
              const updated = formatDate(tpl.updated_at)

              return (
                <div
                  key={tpl.id}
                  className="flex flex-col gap-3 p-4 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{tpl.name}</span>
                      <Badge variant="secondary" className="text-[11px] uppercase">
                        {tpl.channel.replace("_", " ")}
                      </Badge>
                      <Badge variant="outline" className={TONE_CLASSES[badge.tone]}>
                        {badge.label}
                      </Badge>
                      <Badge variant="outline" className="text-[11px]">
                        {isSystem ? "System default" : "Institute customization"}
                      </Badge>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        v{tpl.version_number}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-mono">{tpl.template_key}</span> ·{" "}
                      {tpl.category} · {tpl.language}
                      {updated ? ` · Updated ${updated}` : ""}
                    </p>
                    {isSystem && !tpl.allow_customization ? (
                      <p className="text-xs text-muted-foreground">
                        Protected system template (customization disabled).
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewTarget(tpl)}
                    >
                      <EyeIcon />
                      Preview
                    </Button>
                    {isExternal ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setApprovalsTarget(tpl)}
                      >
                        <ShieldCheckIcon />
                        Approvals
                      </Button>
                    ) : null}
                    {canManage &&
                    !isSubscriptionRestricted &&
                    isSystem &&
                    tpl.allow_customization ? (
                      <Button
                        size="sm"
                        onClick={() =>
                          setEditorState({ mode: "customize", template: tpl })
                        }
                      >
                        <CopyIcon />
                        Customize
                      </Button>
                    ) : null}
                    {canManage &&
                    !isSubscriptionRestricted &&
                    !isSystem &&
                    tpl.status === "draft" ? (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setEditorState({ mode: "edit", template: tpl })
                          }
                        >
                          <PencilIcon />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          onClick={() =>
                            setConfirmAction({ kind: "activate", template: tpl })
                          }
                        >
                          <CheckCircle2Icon />
                          Activate
                        </Button>
                      </>
                    ) : null}
                    {canManage &&
                    !isSubscriptionRestricted &&
                    !isSystem &&
                    (tpl.status === "active" || tpl.status === "disabled") ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setEditorState({
                            mode: "new_version",
                            template: tpl,
                          })
                        }
                      >
                        <GitBranchPlusIcon />
                        New version
                      </Button>
                    ) : null}
                    {canManage &&
                    !isSubscriptionRestricted &&
                    !isSystem &&
                    tpl.status === "active" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setConfirmAction({ kind: "restore", template: tpl })
                        }
                      >
                        <RotateCcwIcon />
                        Restore default
                      </Button>
                    ) : null}
                    {canManage &&
                    !isSubscriptionRestricted &&
                    !isSystem &&
                    tpl.status !== "archived" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() =>
                          setConfirmAction({ kind: "archive", template: tpl })
                        }
                      >
                        <ArchiveIcon />
                        Archive
                      </Button>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {pagination && pagination.total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <p className="tabular-nums">
            Showing {rangeStart}–{rangeEnd} of {pagination.total}
            {filteredTemplates.length !== templates.length
              ? ` (${filteredTemplates.length} matching on this page)`
              : ""}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={offset === 0 || templatesQuery.isFetching}
              onClick={() =>
                setOffset((current) => Math.max(0, current - PAGE_LIMIT))
              }
            >
              <ChevronLeftIcon />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!pagination.has_more || templatesQuery.isFetching}
              onClick={() => setOffset((current) => current + PAGE_LIMIT)}
            >
              Next
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
      ) : null}

      {editorState ? (
        <TemplateEditorDialog
          key={`${editorState.mode}-${editorState.template.id}-${editorState.template.revision}`}
          open
          mode={editorState.mode}
          template={editorState.template}
          variableCatalog={variables}
          onOpenChange={(open) => {
            if (!open) {
              setEditorState(null)
            }
          }}
        />
      ) : null}

      {previewTarget ? (
        <TemplatePreviewDialog
          key={previewTarget.id}
          open
          template={previewTarget}
          onOpenChange={(open) => {
            if (!open) {
              setPreviewTarget(null)
            }
          }}
        />
      ) : null}

      {approvalsTarget ? (
        <TemplateApprovalsDialog
          key={approvalsTarget.id}
          open
          template={approvalsTarget}
          canManage={canManage && !isSubscriptionRestricted}
          canViewProviders={canViewProviders}
          onOpenChange={(open) => {
            if (!open) {
              setApprovalsTarget(null)
            }
          }}
        />
      ) : null}

      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open && !isConfirmPending) {
            setConfirmAction(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.kind === "activate"
                ? "Activate template version?"
                : confirmAction?.kind === "archive"
                  ? "Archive template version?"
                  : "Restore system default?"}
            </DialogTitle>
            <DialogDescription>
              {confirmAction?.kind === "activate"
                ? "Activating locks this version permanently and disables the previously active version in the same scope."
                : confirmAction?.kind === "archive"
                  ? "Archived versions remain preserved for history and cannot be edited. Scheduled messages already snapshotted are not modified."
                  : "Disables active institute overrides for this template key, channel, and language so resolution falls back to the system template."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={isConfirmPending}
              onClick={() => setConfirmAction(null)}
            >
              Cancel
            </Button>
            <Button
              variant={
                confirmAction?.kind === "archive" ? "destructive" : "default"
              }
              disabled={isConfirmPending}
              onClick={() => void handleConfirm()}
            >
              {isConfirmPending ? (
                <Loader2Icon className="animate-spin" />
              ) : null}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
