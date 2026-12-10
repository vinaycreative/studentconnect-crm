"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  Building2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  EyeIcon,
  HistoryIcon,
  KeyRoundIcon,
  MailIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useBranchesList } from "@/features/branches/hooks/use-branches"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
} from "@/features/institutes"
import { useRolesList } from "@/features/roles/hooks/use-roles"

import { getMemberErrorMessage, isMemberPermissionError } from "../errors"
import { useInvitationsList } from "../hooks/use-invitations"
import { useMembersList } from "../hooks/use-members"
import { resolveMemberCapabilities } from "../permissions"
import {
  INVITATION_DEFAULT_PAGE_LIMIT,
  MEMBER_DEFAULT_PAGE_LIMIT,
  MEMBER_SEARCH_MAX_LENGTH,
} from "../schema"
import type {
  BranchSummary,
  InstituteMemberDetail,
  InstituteMemberInvitation,
  InvitationStatus,
  ListInvitationsParams,
  ListMembersParams,
  MemberBranchAccessFilter,
  MemberCrmAccessFilter,
  MemberInvitationFilter,
  MemberLifecycleAction,
  MemberStatusFilter,
} from "../types"
import { MemberBranchesDialog } from "./member-branches-dialog"
import { MemberDetailsSheet } from "./member-details-sheet"
import { MemberFormSheet } from "./member-form-sheet"
import {
  InvitationActionDialog,
  MemberInviteDialog,
} from "./member-invite-dialog"
import { MemberLifecycleDialog } from "./member-lifecycle-dialog"
import { MemberRolesDialog } from "./member-roles-dialog"
import {
  BranchAccessBadge,
  CrmAccessBadge,
  InvitationStatusBadge,
  MemberStatusBadge,
  OwnerBadge,
  formatMemberFullName,
  formatMemberTimestamp,
} from "./member-status-badge"

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

const MEMBER_STATUS_OPTIONS: ReadonlyArray<{
  value: MemberStatusFilter
  label: string
}> = [
  { value: "non_archived", label: "Active & Inactive" },
  { value: "active", label: "Active only" },
  { value: "inactive", label: "Inactive only" },
  { value: "archived", label: "Archived only" },
  { value: "all", label: "All (incl. archived)" },
]

const CRM_ACCESS_OPTIONS: ReadonlyArray<{
  value: MemberCrmAccessFilter
  label: string
}> = [
  { value: "all", label: "All CRM access" },
  { value: "with_access", label: "Linked CRM account" },
  { value: "without_access", label: "No CRM account" },
]

const BRANCH_ACCESS_OPTIONS: ReadonlyArray<{
  value: MemberBranchAccessFilter
  label: string
}> = [
  { value: "all_filter", label: "All branch scopes" },
  { value: "all", label: "All-branch access" },
  { value: "selected", label: "Selected branches" },
]

const INVITATION_FILTER_OPTIONS: ReadonlyArray<{
  value: MemberInvitationFilter
  label: string
}> = [
  { value: "all", label: "All invitation states" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "revoked", label: "Revoked" },
  { value: "expired", label: "Expired" },
  { value: "none", label: "Not invited" },
]

const INVITATION_TAB_STATUS_OPTIONS: ReadonlyArray<{
  value: "all" | InvitationStatus
  label: string
}> = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "revoked", label: "Revoked" },
  { value: "expired", label: "Expired" },
]

function buildMemberListParams(options: {
  search: string
  statusFilter: MemberStatusFilter
  branchAccessFilter: MemberBranchAccessFilter
  branchIdFilter: string
  roleIdFilter: string
  crmAccessFilter: MemberCrmAccessFilter
  invitationFilter: MemberInvitationFilter
  limit: number
  offset: number
}): ListMembersParams {
  const params: ListMembersParams = {
    limit: options.limit,
    offset: options.offset,
  }

  const trimmedSearch = options.search.trim()
  if (trimmedSearch.length > 0) {
    params.search = trimmedSearch
  }

  if (options.statusFilter === "active") {
    params.status = "active"
  } else if (options.statusFilter === "inactive") {
    params.status = "inactive"
  } else if (options.statusFilter === "archived") {
    params.status = "archived"
  } else if (options.statusFilter === "all") {
    params.include_archived = true
  } else {
    params.include_archived = false
  }

  if (options.branchAccessFilter === "all") {
    params.branch_access_type = "all"
  } else if (options.branchAccessFilter === "selected") {
    params.branch_access_type = "selected"
  }

  if (options.branchIdFilter !== "all") {
    params.branch_id = options.branchIdFilter
  }

  if (options.roleIdFilter !== "all") {
    params.role_id = options.roleIdFilter
  }

  if (options.crmAccessFilter === "with_access") {
    params.has_auth = true
  } else if (options.crmAccessFilter === "without_access") {
    params.has_auth = false
  }

  if (options.invitationFilter !== "all") {
    params.invitation_status = options.invitationFilter
  }

  return params
}

function buildInvitationListParams(options: {
  search: string
  statusFilter: "all" | InvitationStatus
  memberIdFilter: string | null
  limit: number
  offset: number
}): ListInvitationsParams {
  const params: ListInvitationsParams = {
    limit: options.limit,
    offset: options.offset,
  }

  const trimmedSearch = options.search.trim()
  if (trimmedSearch.length > 0) {
    params.search = trimmedSearch
  }

  if (options.statusFilter !== "all") {
    params.status = options.statusFilter
  }

  if (options.memberIdFilter) {
    params.member_id = options.memberIdFilter
  }

  return params
}

function MembersLoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="gap-0 py-0">
            <div className="border-b px-4 py-2.5">
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="space-y-2 px-4 py-3.5">
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-32" />
            </div>
          </Card>
        ))}
      </div>
      <SectionCard title="Members" description="Loading institute members…">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-8 w-40" />
          </div>
          <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </div>
      </SectionCard>
    </div>
  )
}

export function MemberManagementView() {
  const { activeInstitute } = useInstitute()
  const { businessOperationsEnabled } = useInstituteEntitlements()
  const {
    authorization,
    authorizedBranches,
    isLoading: isAuthLoading,
    isReady: isAuthReady,
    isError: isAuthError,
    error: authError,
    refetch: refetchAuth,
  } = useAuthorization()

  const [activeTab, setActiveTab] = useState<"members" | "invitations">(
    "members",
  )

  // Members filters & pagination
  const [searchInput, setSearchInput] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [statusFilter, setStatusFilter] =
    useState<MemberStatusFilter>("non_archived")
  const [branchAccessFilter, setBranchAccessFilter] =
    useState<MemberBranchAccessFilter>("all_filter")
  const [branchIdFilter, setBranchIdFilter] = useState("all")
  const [roleIdFilter, setRoleIdFilter] = useState("all")
  const [crmAccessFilter, setCrmAccessFilter] =
    useState<MemberCrmAccessFilter>("all")
  const [invitationFilter, setInvitationFilter] =
    useState<MemberInvitationFilter>("all")
  const [limit, setLimit] = useState<number>(MEMBER_DEFAULT_PAGE_LIMIT)
  const [offset, setOffset] = useState<number>(0)

  // Invitations filters & pagination
  const [inviteSearchInput, setInviteSearchInput] = useState("")
  const [appliedInviteSearch, setAppliedInviteSearch] = useState("")
  const [inviteStatusFilter, setInviteStatusFilter] = useState<
    "all" | InvitationStatus
  >("all")
  const [inviteMemberFilter, setInviteMemberFilter] = useState<{
    id: string
    name: string
  } | null>(null)
  const [inviteLimit, setInviteLimit] = useState<number>(
    INVITATION_DEFAULT_PAGE_LIMIT,
  )
  const [inviteOffset, setInviteOffset] = useState<number>(0)

  // Dialogs & sheets
  const [detailsMemberId, setDetailsMemberId] = useState<string | null>(null)
  const [formState, setFormState] = useState<{
    open: boolean
    mode: "create" | "edit"
    member: InstituteMemberDetail | null
  }>({ open: false, mode: "create", member: null })
  const [rolesTarget, setRolesTarget] =
    useState<InstituteMemberDetail | null>(null)
  const [branchesTarget, setBranchesTarget] =
    useState<InstituteMemberDetail | null>(null)
  const [inviteTarget, setInviteTarget] =
    useState<InstituteMemberDetail | null>(null)
  const [lifecycleState, setLifecycleState] = useState<{
    open: boolean
    member: InstituteMemberDetail | null
    action: MemberLifecycleAction | null
  }>({ open: false, member: null, action: null })
  const [invitationActionState, setInvitationActionState] = useState<{
    open: boolean
    invitation: InstituteMemberInvitation | null
    action: "resend" | "revoke" | null
  }>({ open: false, invitation: null, action: null })

  const memberSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inviteSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const capabilities = useMemo(
    () =>
      resolveMemberCapabilities({
        auth: authorization,
        institute: activeInstitute,
        businessOperationsEnabled,
      }),
    [activeInstitute, authorization, businessOperationsEnabled],
  )

  const memberListParams = useMemo(
    () =>
      buildMemberListParams({
        search: appliedSearch,
        statusFilter,
        branchAccessFilter,
        branchIdFilter,
        roleIdFilter,
        crmAccessFilter,
        invitationFilter,
        limit,
        offset,
      }),
    [
      appliedSearch,
      branchAccessFilter,
      branchIdFilter,
      crmAccessFilter,
      invitationFilter,
      limit,
      offset,
      roleIdFilter,
      statusFilter,
    ],
  )

  const invitationListParams = useMemo(
    () =>
      buildInvitationListParams({
        search: appliedInviteSearch,
        statusFilter: inviteStatusFilter,
        memberIdFilter: inviteMemberFilter?.id ?? null,
        limit: inviteLimit,
        offset: inviteOffset,
      }),
    [
      appliedInviteSearch,
      inviteLimit,
      inviteMemberFilter?.id,
      inviteOffset,
      inviteStatusFilter,
    ],
  )

  const membersQuery = useMembersList(memberListParams, {
    enabled: isAuthReady && capabilities.canRead,
  })

  const invitationsQuery = useInvitationsList(invitationListParams, {
    enabled: isAuthReady && capabilities.canRead,
  })

  const rolesQuery = useRolesList(undefined, {
    enabled: isAuthReady && capabilities.canRead && capabilities.canReadRoles,
  })

  const branchesQuery = useBranchesList(
    { include_archived: false, limit: 100, offset: 0 },
    {
      enabled:
        isAuthReady && capabilities.canRead && capabilities.canReadBranches,
    },
  )

  const availableRoles = useMemo(
    () => rolesQuery.data ?? [],
    [rolesQuery.data],
  )

  const availableBranches = useMemo<BranchSummary[]>(() => {
    if (capabilities.canReadBranches && branchesQuery.data?.data.branches) {
      return branchesQuery.data.data.branches.map((branch) => ({
        id: branch.id,
        code: branch.code,
        name: branch.name,
        is_default: branch.is_default,
        status: branch.status,
      }))
    }
    return authorizedBranches.filter((branch) => branch.status !== "archived")
  }, [
    authorizedBranches,
    branchesQuery.data,
    capabilities.canReadBranches,
  ])

  const members = useMemo(
    () => membersQuery.data?.data.members ?? [],
    [membersQuery.data?.data.members],
  )
  const memberPagination = membersQuery.data?.pagination ?? {
    total: 0,
    limit,
    offset,
  }

  const invitations = useMemo(
    () => invitationsQuery.data?.data.invitations ?? [],
    [invitationsQuery.data?.data.invitations],
  )
  const invitationPagination = invitationsQuery.data?.pagination ?? {
    total: 0,
    limit: inviteLimit,
    offset: inviteOffset,
  }

  const memberNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const member of members) {
      map.set(member.id, formatMemberFullName(member))
    }
    return map
  }, [members])

  function handleSearchChange(value: string) {
    setSearchInput(value)
    if (memberSearchTimerRef.current) {
      clearTimeout(memberSearchTimerRef.current)
    }
    memberSearchTimerRef.current = setTimeout(() => {
      setAppliedSearch(value)
      setOffset(0)
    }, 250)
  }

  function handleInviteSearchChange(value: string) {
    setInviteSearchInput(value)
    if (inviteSearchTimerRef.current) {
      clearTimeout(inviteSearchTimerRef.current)
    }
    inviteSearchTimerRef.current = setTimeout(() => {
      setAppliedInviteSearch(value)
      setInviteOffset(0)
    }, 250)
  }

  function resetMemberFilters() {
    if (memberSearchTimerRef.current) {
      clearTimeout(memberSearchTimerRef.current)
    }
    setSearchInput("")
    setAppliedSearch("")
    setStatusFilter("non_archived")
    setBranchAccessFilter("all_filter")
    setBranchIdFilter("all")
    setRoleIdFilter("all")
    setCrmAccessFilter("all")
    setInvitationFilter("all")
    setOffset(0)
  }

  function resetInvitationFilters() {
    if (inviteSearchTimerRef.current) {
      clearTimeout(inviteSearchTimerRef.current)
    }
    setInviteSearchInput("")
    setAppliedInviteSearch("")
    setInviteStatusFilter("all")
    setInviteMemberFilter(null)
    setInviteOffset(0)
  }

  const hasActiveMemberFilters =
    appliedSearch.trim().length > 0 ||
    statusFilter !== "non_archived" ||
    branchAccessFilter !== "all_filter" ||
    branchIdFilter !== "all" ||
    roleIdFilter !== "all" ||
    crmAccessFilter !== "all" ||
    invitationFilter !== "all"

  const hasActiveInviteFilters =
    appliedInviteSearch.trim().length > 0 ||
    inviteStatusFilter !== "all" ||
    inviteMemberFilter !== null

  const memberRangeStart =
    memberPagination.total === 0 ? 0 : memberPagination.offset + 1
  const memberRangeEnd = Math.min(
    memberPagination.offset + members.length,
    memberPagination.total,
  )
  const memberHasPrevious = memberPagination.offset > 0
  const memberHasNext =
    memberPagination.offset + memberPagination.limit < memberPagination.total

  const inviteRangeStart =
    invitationPagination.total === 0 ? 0 : invitationPagination.offset + 1
  const inviteRangeEnd = Math.min(
    invitationPagination.offset + invitations.length,
    invitationPagination.total,
  )
  const inviteHasPrevious = invitationPagination.offset > 0
  const inviteHasNext =
    invitationPagination.offset + invitationPagination.limit <
    invitationPagination.total

  const selectedStatusLabel =
    MEMBER_STATUS_OPTIONS.find((opt) => opt.value === statusFilter)?.label ??
    "Active & Inactive"
  const selectedCrmAccessLabel =
    CRM_ACCESS_OPTIONS.find((opt) => opt.value === crmAccessFilter)?.label ??
    "All CRM access"
  const selectedBranchScopeLabel =
    BRANCH_ACCESS_OPTIONS.find((opt) => opt.value === branchAccessFilter)
      ?.label ?? "All branch scopes"
  const selectedInvitationFilterLabel =
    INVITATION_FILTER_OPTIONS.find((opt) => opt.value === invitationFilter)
      ?.label ?? "All invitation states"
  const selectedBranchName =
    branchIdFilter === "all"
      ? "All visible branches"
      : (availableBranches.find((b) => b.id === branchIdFilter)?.name ??
        "Branch filter")
  const selectedRoleName =
    roleIdFilter === "all"
      ? "All roles"
      : (availableRoles.find((r) => r.id === roleIdFilter)?.name ??
        "Role filter")
  const selectedInviteTabStatusLabel =
    INVITATION_TAB_STATUS_OPTIONS.find((o) => o.value === inviteStatusFilter)
      ?.label ?? "All statuses"

  function openCreateForm() {
    setFormState({ open: true, mode: "create", member: null })
  }

  function openEditForm(member: InstituteMemberDetail) {
    setFormState({ open: true, mode: "edit", member })
  }

  function openMemberInvitationsTab(member: InstituteMemberDetail) {
    setInviteMemberFilter({
      id: member.id,
      name: formatMemberFullName(member),
    })
    setInviteOffset(0)
    setActiveTab("invitations")
  }

  const crmAccessOnPageCount = useMemo(
    () => members.filter((member) => member.has_crm_access).length,
    [members],
  )

  return (
    <>
      <PageHeader
        title="Members & Invitations"
        description="Manage institute member profiles, role & branch assignments, lifecycle status, and CRM invitations."
        actions={
          isAuthReady && capabilities.canManageMembers ? (
            <Button
              disabled={!capabilities.canCreateMember}
              title={capabilities.createBlockedReason ?? undefined}
              onClick={openCreateForm}
            >
              <PlusIcon data-icon="inline-start" />
              Add member
            </Button>
          ) : null
        }
      />

      {isAuthLoading ? (
        <MembersLoadingSkeleton />
      ) : isAuthError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t verify member permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getMemberErrorMessage(
                authError,
                "Unable to load your authorization for this institute.",
              )}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetchAuth()}
            >
              <RefreshCwIcon />
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : !capabilities.canRead ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ShieldAlertIcon className="size-6" />
            </div>
            <div className="max-w-md space-y-1">
              <h2 className="text-base font-semibold">
                Member directory restricted
              </h2>
              <p className="text-sm text-muted-foreground">
                Your current access in {activeInstitute?.name ?? "this institute"}{" "}
                does not include <code>members.read</code>,{" "}
                <code>members.manage</code>, or <code>members.invite</code>.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/dashboard" />}
            >
              Return to Dashboard
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {capabilities.memberMutationsBlockedReason &&
          capabilities.inviteMutationsBlockedReason ? (
            <Alert>
              <CircleAlertIcon />
              <AlertTitle>
                {capabilities.canManageMembers || capabilities.canInviteMembers
                  ? "Member & invitation changes unavailable"
                  : "Read-only member access"}
              </AlertTitle>
              <AlertDescription>
                {capabilities.memberMutationsBlockedReason}
              </AlertDescription>
            </Alert>
          ) : capabilities.memberMutationsBlockedReason &&
            capabilities.canManageMembers ? (
            <Alert>
              <CircleAlertIcon />
              <AlertTitle>Member changes unavailable</AlertTitle>
              <AlertDescription>
                {capabilities.memberMutationsBlockedReason}
              </AlertDescription>
            </Alert>
          ) : null}

          <StatGrid
            stats={[
              {
                label: "Matching members",
                value: membersQuery.isPending ? "—" : memberPagination.total,
                icon: UsersIcon,
                hint: selectedStatusLabel,
              },
              {
                label: "CRM access (page)",
                value: membersQuery.isPending
                  ? "—"
                  : `${crmAccessOnPageCount} / ${members.length}`,
                icon: KeyRoundIcon,
                hint: "Active linked memberships",
              },
              {
                label: "Invitations",
                value: invitationsQuery.isPending
                  ? "—"
                  : invitationPagination.total,
                icon: MailIcon,
                hint: selectedInviteTabStatusLabel,
              },
              {
                label: "Your branch scope",
                value: capabilities.hasAllBranchScope
                  ? "All branches"
                  : `${authorizedBranches.length} visible`,
                icon: Building2Icon,
                hint: capabilities.hasAllBranchScope
                  ? "Institute-wide scope"
                  : "Selected-branch scope",
              },
            ]}
          />

          <div
            role="tablist"
            aria-label="Members and invitations views"
            className="inline-flex w-fit items-center gap-1 rounded-lg border bg-muted/50 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "members"}
              onClick={() => setActiveTab("members")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === "members"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <UsersIcon className="size-3.5" />
              Members
              {!membersQuery.isPending ? (
                <Badge variant="secondary" className="ml-1 text-[11px] tabular-nums">
                  {memberPagination.total}
                </Badge>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "invitations"}
              onClick={() => setActiveTab("invitations")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === "invitations"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <MailIcon className="size-3.5" />
              Invitations
              {!invitationsQuery.isPending ? (
                <Badge variant="secondary" className="ml-1 text-[11px] tabular-nums">
                  {invitationPagination.total}
                </Badge>
              ) : null}
            </button>
          </div>

          {activeTab === "members" ? (
            <SectionCard
              title="Institute members"
              description="Memberships are scoped to this institute; CRM access depends on an active linked account and invitation acceptance."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  disabled={membersQuery.isFetching}
                  onClick={() => void membersQuery.refetch()}
                >
                  <RefreshCwIcon
                    className={
                      membersQuery.isFetching ? "animate-spin" : undefined
                    }
                  />
                  Refresh
                </Button>
              }
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-64 max-w-full">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={searchInput}
                      maxLength={MEMBER_SEARCH_MAX_LENGTH}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      placeholder="Search name, email, phone…"
                      aria-label="Search members"
                      className="pl-8"
                    />
                  </div>

                  <Select
                    value={statusFilter}
                    onValueChange={(value) => {
                      if (value) {
                        setStatusFilter(value as MemberStatusFilter)
                        setOffset(0)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter members by status"
                      className="w-44"
                    >
                      <SelectValue>{selectedStatusLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {MEMBER_STATUS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={crmAccessFilter}
                    onValueChange={(value) => {
                      if (value) {
                        setCrmAccessFilter(value as MemberCrmAccessFilter)
                        setOffset(0)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter by CRM access"
                      className="w-44"
                    >
                      <SelectValue>{selectedCrmAccessLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {CRM_ACCESS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={invitationFilter}
                    onValueChange={(value) => {
                      if (value) {
                        setInvitationFilter(value as MemberInvitationFilter)
                        setOffset(0)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter by invitation status"
                      className="w-44"
                    >
                      <SelectValue>{selectedInvitationFilterLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {INVITATION_FILTER_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={branchAccessFilter}
                    onValueChange={(value) => {
                      if (value) {
                        setBranchAccessFilter(value as MemberBranchAccessFilter)
                        setOffset(0)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter by branch access scope"
                      className="w-44"
                    >
                      <SelectValue>{selectedBranchScopeLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {BRANCH_ACCESS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {availableBranches.length > 0 ? (
                    <Select
                      value={branchIdFilter}
                      onValueChange={(value) => {
                        if (value) {
                          setBranchIdFilter(value)
                          setOffset(0)
                        }
                      }}
                    >
                      <SelectTrigger
                        aria-label="Filter by branch"
                        className="w-44"
                      >
                        <SelectValue>{selectedBranchName}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All visible branches</SelectItem>
                        {availableBranches.map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {branch.name} ({branch.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : null}

                  {capabilities.canReadRoles && availableRoles.length > 0 ? (
                    <Select
                      value={roleIdFilter}
                      onValueChange={(value) => {
                        if (value) {
                          setRoleIdFilter(value)
                          setOffset(0)
                        }
                      }}
                    >
                      <SelectTrigger
                        aria-label="Filter by role"
                        className="w-44"
                      >
                        <SelectValue>{selectedRoleName}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All roles</SelectItem>
                        {availableRoles.map((role) => (
                          <SelectItem key={role.id} value={role.id}>
                            {role.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : null}

                  <Select
                    value={String(limit)}
                    onValueChange={(value) => {
                      if (value) {
                        setLimit(Number(value))
                        setOffset(0)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Members per page"
                      className="w-32"
                    >
                      <SelectValue>{limit} per page</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {PAGE_SIZE_OPTIONS.map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size} per page
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {hasActiveMemberFilters ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={resetMemberFilters}
                    >
                      <XIcon />
                      Reset
                    </Button>
                  ) : null}
                </div>

                {membersQuery.isPending ? (
                  <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Skeleton key={index} className="h-11 w-full" />
                    ))}
                  </div>
                ) : membersQuery.isError ? (
                  <Alert
                    variant="destructive"
                    className="border-destructive/30 bg-destructive/5"
                  >
                    <CircleAlertIcon />
                    <AlertTitle>
                      {isMemberPermissionError(membersQuery.error)
                        ? "Access denied"
                        : "Couldn't load members"}
                    </AlertTitle>
                    <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                      <span>
                        {getMemberErrorMessage(
                          membersQuery.error,
                          "Unable to fetch institute members.",
                        )}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void membersQuery.refetch()}
                      >
                        <RefreshCwIcon />
                        Try again
                      </Button>
                    </AlertDescription>
                  </Alert>
                ) : members.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
                    <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <UsersIcon className="size-5" />
                    </div>
                    {memberPagination.total > 0 && offset > 0 ? (
                      <>
                        <div className="space-y-1">
                          <p className="text-sm font-medium">
                            No members on this page
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {memberPagination.total} matching members exist on
                            earlier pages.
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setOffset(0)}
                        >
                          Go to first page
                        </Button>
                      </>
                    ) : (
                      <>
                        <div className="space-y-1">
                          <p className="text-sm font-medium">
                            No members match your criteria
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {hasActiveMemberFilters
                              ? "Try adjusting your search or filter settings."
                              : "Add your first institute member to get started."}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          {hasActiveMemberFilters ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={resetMemberFilters}
                            >
                              Reset filters
                            </Button>
                          ) : null}
                          {capabilities.canCreateMember ? (
                            <Button size="sm" onClick={openCreateForm}>
                              <PlusIcon />
                              Add member
                            </Button>
                          ) : null}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto rounded-lg border">
                      <Table>
                        <TableHeader className="bg-muted/50">
                          <TableRow>
                            <TableHead>Member</TableHead>
                            <TableHead>Roles</TableHead>
                            <TableHead>Branch access</TableHead>
                            <TableHead>CRM &amp; Invitation</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {members.map((member) => {
                            const fullName = formatMemberFullName(member)
                            const latestInvite = member.latest_invitation
                            const canEdit = capabilities.canEditMember(member)
                            const canManageRoles =
                              capabilities.canManageMemberRoles(member)
                            const canManageBranches =
                              capabilities.canManageMemberBranches(member)
                            const canInvite =
                              capabilities.canInviteMember(member)
                            const canResendLatest = latestInvite
                              ? capabilities.canResendInvitation(latestInvite)
                              : false
                            const canRevokeLatest = latestInvite
                              ? capabilities.canRevokeInvitation(latestInvite)
                              : false
                            const canDeactivate =
                              capabilities.canDeactivateMember(member)
                            const canReactivate =
                              capabilities.canReactivateMember(member)
                            const canArchive =
                              capabilities.canArchiveMember(member)

                            return (
                              <TableRow key={member.id}>
                                <TableCell>
                                  <div className="space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDetailsMemberId(member.id)
                                        }
                                        className="rounded-xs text-left font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                      >
                                        {fullName}
                                      </button>
                                      {member.is_owner ? <OwnerBadge /> : null}
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                      {[member.email, member.phone]
                                        .filter(Boolean)
                                        .join(" · ") || "No contact info"}
                                    </p>
                                  </div>
                                </TableCell>

                                <TableCell>
                                  {member.roles.length === 0 ? (
                                    <span className="text-xs text-muted-foreground">
                                      {member.is_owner
                                        ? "Owner access"
                                        : "No roles"}
                                    </span>
                                  ) : (
                                    <div className="flex flex-wrap gap-1">
                                      {member.roles.slice(0, 2).map((role) => (
                                        <Badge
                                          key={role.id}
                                          variant="secondary"
                                          className="text-xs"
                                        >
                                          {role.name}
                                        </Badge>
                                      ))}
                                      {member.roles.length > 2 ? (
                                        <Badge
                                          variant="outline"
                                          className="text-xs tabular-nums"
                                        >
                                          +{member.roles.length - 2}
                                        </Badge>
                                      ) : null}
                                    </div>
                                  )}
                                </TableCell>

                                <TableCell>
                                  <BranchAccessBadge
                                    branchAccessType={member.branch_access_type}
                                    assignedCount={
                                      member.assigned_branch_ids.length
                                    }
                                  />
                                </TableCell>

                                <TableCell>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <CrmAccessBadge
                                      hasCrmAccess={member.has_crm_access}
                                      authId={member.auth_id}
                                    />
                                    <InvitationStatusBadge
                                      status={latestInvite?.status}
                                    />
                                  </div>
                                  {latestInvite &&
                                  (latestInvite.status === "pending" ||
                                    latestInvite.status === "expired") ? (
                                    <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                                      {latestInvite.status === "expired"
                                        ? "Expired "
                                        : "Expires "}
                                      {formatMemberTimestamp(
                                        latestInvite.expires_at,
                                      )}
                                    </p>
                                  ) : null}
                                </TableCell>

                                <TableCell>
                                  <MemberStatusBadge status={member.status} />
                                </TableCell>

                                <TableCell className="text-right">
                                  <div className="inline-flex items-center justify-end gap-1">
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label={`View ${fullName} details`}
                                      onClick={() =>
                                        setDetailsMemberId(member.id)
                                      }
                                    >
                                      <EyeIcon />
                                    </Button>

                                    <DropdownMenu>
                                      <DropdownMenuTrigger
                                        render={
                                          <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label={`Actions for ${fullName}`}
                                          />
                                        }
                                      >
                                        <MoreHorizontalIcon />
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent
                                        align="end"
                                        className="min-w-52"
                                      >
                                        <DropdownMenuGroup>
                                          <DropdownMenuItem
                                            onClick={() =>
                                              setDetailsMemberId(member.id)
                                            }
                                          >
                                            <EyeIcon />
                                            View details
                                          </DropdownMenuItem>
                                          {canEdit ? (
                                            <DropdownMenuItem
                                              onClick={() =>
                                                openEditForm(member)
                                              }
                                            >
                                              <PencilIcon />
                                              Edit profile
                                            </DropdownMenuItem>
                                          ) : null}
                                          {canManageRoles ? (
                                            <DropdownMenuItem
                                              onClick={() =>
                                                setRolesTarget(member)
                                              }
                                            >
                                              <ShieldCheckIcon />
                                              Manage roles
                                            </DropdownMenuItem>
                                          ) : null}
                                          {canManageBranches ? (
                                            <DropdownMenuItem
                                              onClick={() =>
                                                setBranchesTarget(member)
                                              }
                                            >
                                              <Building2Icon />
                                              Manage branch access
                                            </DropdownMenuItem>
                                          ) : null}
                                        </DropdownMenuGroup>

                                        <DropdownMenuSeparator />

                                        <DropdownMenuGroup>
                                          {canInvite ? (
                                            <DropdownMenuItem
                                              onClick={() =>
                                                setInviteTarget(member)
                                              }
                                            >
                                              <MailIcon />
                                              Send CRM invitation
                                            </DropdownMenuItem>
                                          ) : null}
                                          {canResendLatest && latestInvite ? (
                                            <DropdownMenuItem
                                              onClick={() =>
                                                setInvitationActionState({
                                                  open: true,
                                                  invitation: latestInvite,
                                                  action: "resend",
                                                })
                                              }
                                            >
                                              <RotateCcwIcon />
                                              Resend invitation
                                            </DropdownMenuItem>
                                          ) : null}
                                          {canRevokeLatest && latestInvite ? (
                                            <DropdownMenuItem
                                              variant="destructive"
                                              onClick={() =>
                                                setInvitationActionState({
                                                  open: true,
                                                  invitation: latestInvite,
                                                  action: "revoke",
                                                })
                                              }
                                            >
                                              <XIcon />
                                              Revoke invitation
                                            </DropdownMenuItem>
                                          ) : null}
                                          <DropdownMenuItem
                                            onClick={() =>
                                              openMemberInvitationsTab(member)
                                            }
                                          >
                                            <HistoryIcon />
                                            Invitation history
                                          </DropdownMenuItem>
                                        </DropdownMenuGroup>

                                        {canDeactivate ||
                                        canReactivate ||
                                        canArchive ? (
                                          <>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuGroup>
                                              {canDeactivate ? (
                                                <DropdownMenuItem
                                                  onClick={() =>
                                                    setLifecycleState({
                                                      open: true,
                                                      member,
                                                      action: "deactivate",
                                                    })
                                                  }
                                                >
                                                  <PowerIcon />
                                                  Deactivate member
                                                </DropdownMenuItem>
                                              ) : null}
                                              {canReactivate ? (
                                                <DropdownMenuItem
                                                  onClick={() =>
                                                    setLifecycleState({
                                                      open: true,
                                                      member,
                                                      action: "reactivate",
                                                    })
                                                  }
                                                >
                                                  <PowerIcon />
                                                  Reactivate member
                                                </DropdownMenuItem>
                                              ) : null}
                                              {canArchive ? (
                                                <DropdownMenuItem
                                                  variant="destructive"
                                                  onClick={() =>
                                                    setLifecycleState({
                                                      open: true,
                                                      member,
                                                      action: "archive",
                                                    })
                                                  }
                                                >
                                                  <ArchiveIcon />
                                                  Archive member
                                                </DropdownMenuItem>
                                              ) : null}
                                            </DropdownMenuGroup>
                                          </>
                                        ) : null}
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        Showing {memberRangeStart}–{memberRangeEnd} of{" "}
                        {memberPagination.total}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            !memberHasPrevious || membersQuery.isFetching
                          }
                          onClick={() =>
                            setOffset(
                              Math.max(
                                0,
                                memberPagination.offset -
                                  memberPagination.limit,
                              ),
                            )
                          }
                        >
                          <ChevronLeftIcon />
                          Previous
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!memberHasNext || membersQuery.isFetching}
                          onClick={() =>
                            setOffset(
                              memberPagination.offset + memberPagination.limit,
                            )
                          }
                        >
                          Next
                          <ChevronRightIcon />
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </SectionCard>
          ) : (
            <SectionCard
              title="Invitation history"
              description="Track sent, pending, accepted, revoked, and expired CRM invitations."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  disabled={invitationsQuery.isFetching}
                  onClick={() => void invitationsQuery.refetch()}
                >
                  <RefreshCwIcon
                    className={
                      invitationsQuery.isFetching ? "animate-spin" : undefined
                    }
                  />
                  Refresh
                </Button>
              }
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-64 max-w-full">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={inviteSearchInput}
                      maxLength={MEMBER_SEARCH_MAX_LENGTH}
                      onChange={(e) => handleInviteSearchChange(e.target.value)}
                      placeholder="Search by invited email…"
                      aria-label="Search invitations by email"
                      className="pl-8"
                    />
                  </div>

                  <Select
                    value={inviteStatusFilter}
                    onValueChange={(value) => {
                      if (value) {
                        setInviteStatusFilter(value as "all" | InvitationStatus)
                        setInviteOffset(0)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter invitations by status"
                      className="w-44"
                    >
                      <SelectValue>{selectedInviteTabStatusLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {INVITATION_TAB_STATUS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={String(inviteLimit)}
                    onValueChange={(value) => {
                      if (value) {
                        setInviteLimit(Number(value))
                        setInviteOffset(0)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Invitations per page"
                      className="w-32"
                    >
                      <SelectValue>{inviteLimit} per page</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {PAGE_SIZE_OPTIONS.map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size} per page
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {inviteMemberFilter ? (
                    <Badge variant="secondary" className="gap-1.5 pr-1">
                      <span>Member: {inviteMemberFilter.name}</span>
                      <button
                        type="button"
                        aria-label="Clear member filter"
                        onClick={() => {
                          setInviteMemberFilter(null)
                          setInviteOffset(0)
                        }}
                        className="rounded-full p-0.5 hover:bg-background/60"
                      >
                        <XIcon className="size-3" />
                      </button>
                    </Badge>
                  ) : null}

                  {hasActiveInviteFilters ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={resetInvitationFilters}
                    >
                      <XIcon />
                      Reset
                    </Button>
                  ) : null}
                </div>

                {invitationsQuery.isPending ? (
                  <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <Skeleton key={index} className="h-11 w-full" />
                    ))}
                  </div>
                ) : invitationsQuery.isError ? (
                  <Alert
                    variant="destructive"
                    className="border-destructive/30 bg-destructive/5"
                  >
                    <CircleAlertIcon />
                    <AlertTitle>Couldn&apos;t load invitations</AlertTitle>
                    <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                      <span>
                        {getMemberErrorMessage(
                          invitationsQuery.error,
                          "Unable to fetch institute invitations.",
                        )}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void invitationsQuery.refetch()}
                      >
                        <RefreshCwIcon />
                        Try again
                      </Button>
                    </AlertDescription>
                  </Alert>
                ) : invitations.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
                    <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <MailIcon className="size-5" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium">
                        No invitations found
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {hasActiveInviteFilters
                          ? "Try clearing filters or search terms."
                          : "Invite an active, unlinked member from the Members tab."}
                      </p>
                    </div>
                    {hasActiveInviteFilters ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={resetInvitationFilters}
                      >
                        Reset filters
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto rounded-lg border">
                      <Table>
                        <TableHeader className="bg-muted/50">
                          <TableRow>
                            <TableHead>Email &amp; Member</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Sent</TableHead>
                            <TableHead>Expiry / Outcome</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {invitations.map((invitation) => {
                            const memberLabel =
                              memberNameById.get(invitation.member_id) ?? null
                            const canResend =
                              capabilities.canResendInvitation(invitation)
                            const canRevoke =
                              capabilities.canRevokeInvitation(invitation)

                            return (
                              <TableRow key={invitation.id}>
                                <TableCell>
                                  <div className="space-y-0.5">
                                    <p className="font-medium">
                                      {invitation.email}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDetailsMemberId(invitation.member_id)
                                      }
                                      className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                                    >
                                      {memberLabel
                                        ? `Member: ${memberLabel}`
                                        : "View member details"}
                                    </button>
                                  </div>
                                </TableCell>

                                <TableCell>
                                  <InvitationStatusBadge
                                    status={invitation.status}
                                  />
                                </TableCell>

                                <TableCell className="text-xs text-muted-foreground tabular-nums">
                                  {formatMemberTimestamp(invitation.sent_at)}
                                </TableCell>

                                <TableCell className="text-xs text-muted-foreground tabular-nums">
                                  {invitation.status === "accepted" &&
                                  invitation.accepted_at
                                    ? `Accepted ${formatMemberTimestamp(invitation.accepted_at)}`
                                    : invitation.status === "revoked" &&
                                        invitation.revoked_at
                                      ? `Revoked ${formatMemberTimestamp(invitation.revoked_at)}`
                                      : invitation.status === "expired"
                                        ? `Expired ${formatMemberTimestamp(invitation.expires_at)}`
                                        : `Expires ${formatMemberTimestamp(invitation.expires_at)}`}
                                </TableCell>

                                <TableCell className="text-right">
                                  <div className="inline-flex items-center justify-end gap-1">
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label="View member details"
                                      onClick={() =>
                                        setDetailsMemberId(invitation.member_id)
                                      }
                                    >
                                      <EyeIcon />
                                    </Button>
                                    {canResend ? (
                                      <Button
                                        variant="outline"
                                        size="xs"
                                        onClick={() =>
                                          setInvitationActionState({
                                            open: true,
                                            invitation,
                                            action: "resend",
                                          })
                                        }
                                      >
                                        <RotateCcwIcon />
                                        Resend
                                      </Button>
                                    ) : null}
                                    {canRevoke ? (
                                      <Button
                                        variant="outline"
                                        size="xs"
                                        onClick={() =>
                                          setInvitationActionState({
                                            open: true,
                                            invitation,
                                            action: "revoke",
                                          })
                                        }
                                      >
                                        Revoke
                                      </Button>
                                    ) : null}
                                  </div>
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        Showing {inviteRangeStart}–{inviteRangeEnd} of{" "}
                        {invitationPagination.total}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            !inviteHasPrevious || invitationsQuery.isFetching
                          }
                          onClick={() =>
                            setInviteOffset(
                              Math.max(
                                0,
                                invitationPagination.offset -
                                  invitationPagination.limit,
                              ),
                            )
                          }
                        >
                          <ChevronLeftIcon />
                          Previous
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            !inviteHasNext || invitationsQuery.isFetching
                          }
                          onClick={() =>
                            setInviteOffset(
                              invitationPagination.offset +
                                invitationPagination.limit,
                            )
                          }
                        >
                          Next
                          <ChevronRightIcon />
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </SectionCard>
          )}
        </>
      )}

      <MemberDetailsSheet
        memberId={detailsMemberId}
        open={Boolean(detailsMemberId)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsMemberId(null)
          }
        }}
        capabilities={capabilities}
        onEdit={(member) => openEditForm(member)}
        onManageRoles={(member) => setRolesTarget(member)}
        onManageBranches={(member) => setBranchesTarget(member)}
        onInvite={(member) => setInviteTarget(member)}
        onInvitationAction={(invitation, action) =>
          setInvitationActionState({ open: true, invitation, action })
        }
        onLifecycleAction={(member, action) =>
          setLifecycleState({ open: true, member, action })
        }
      />

      <MemberFormSheet
        open={formState.open}
        onOpenChange={(open) =>
          setFormState((prev) => ({ ...prev, open }))
        }
        mode={formState.mode}
        member={formState.member}
        availableRoles={availableRoles}
        availableBranches={availableBranches}
        capabilities={capabilities}
      />

      <MemberRolesDialog
        open={Boolean(rolesTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRolesTarget(null)
          }
        }}
        member={rolesTarget}
        availableRoles={availableRoles}
        isRolesLoading={rolesQuery.isPending}
        capabilities={capabilities}
      />

      <MemberBranchesDialog
        open={Boolean(branchesTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setBranchesTarget(null)
          }
        }}
        member={branchesTarget}
        availableBranches={availableBranches}
        isBranchesLoading={
          capabilities.canReadBranches ? branchesQuery.isPending : false
        }
        capabilities={capabilities}
      />

      <MemberInviteDialog
        open={Boolean(inviteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setInviteTarget(null)
          }
        }}
        member={inviteTarget}
      />

      <MemberLifecycleDialog
        open={lifecycleState.open}
        onOpenChange={(open) =>
          setLifecycleState((prev) => ({ ...prev, open }))
        }
        member={lifecycleState.member}
        action={lifecycleState.action}
      />

      <InvitationActionDialog
        open={invitationActionState.open}
        onOpenChange={(open) =>
          setInvitationActionState((prev) => ({ ...prev, open }))
        }
        invitation={invitationActionState.invitation}
        action={invitationActionState.action}
      />
    </>
  )
}
