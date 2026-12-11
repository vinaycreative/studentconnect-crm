"use client"

import {
  ArchiveIcon,
  Building2Icon,
  CircleAlertIcon,
  MailIcon,
  PencilIcon,
  PhoneIcon,
  PowerIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  UserIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"

import { getMemberErrorMessage } from "../errors"
import { useInvitationsList } from "../hooks/use-invitations"
import {
  useMemberBranchAccess,
  useMemberDetails,
  useMemberPermissions,
} from "../hooks/use-member-details"
import { useRevokeMemberRole } from "../hooks/use-member-mutations"
import type { MemberCapabilities } from "../permissions"
import { extractNotificationPreferences } from "../schema"
import type {
  InstituteMemberDetail,
  InstituteMemberInvitation,
  MemberLifecycleAction,
} from "../types"
import {
  BranchAccessBadge,
  CrmAccessBadge,
  InvitationStatusBadge,
  MemberStatusBadge,
  OwnerBadge,
  formatMemberFullName,
  formatMemberTimestamp,
} from "./member-status-badge"

type MemberDetailsSheetProps = {
  memberId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  capabilities: MemberCapabilities
  onEdit: (member: InstituteMemberDetail) => void
  onManageRoles: (member: InstituteMemberDetail) => void
  onManageBranches: (member: InstituteMemberDetail) => void
  onInvite: (member: InstituteMemberDetail) => void
  onInvitationAction: (
    invitation: InstituteMemberInvitation,
    action: "resend" | "revoke",
  ) => void
  onLifecycleAction: (
    member: InstituteMemberDetail,
    action: MemberLifecycleAction,
  ) => void
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="break-words text-sm text-foreground">
        {value && value.trim().length > 0 ? value : "—"}
      </p>
    </div>
  )
}

export function MemberDetailsSheet({
  memberId,
  open,
  onOpenChange,
  capabilities,
  onEdit,
  onManageRoles,
  onManageBranches,
  onInvite,
  onInvitationAction,
  onLifecycleAction,
}: MemberDetailsSheetProps) {
  const detailQuery = useMemberDetails(memberId, {
    enabled: open && Boolean(memberId),
  })
  const permissionsQuery = useMemberPermissions(memberId, {
    enabled: open && Boolean(memberId) && capabilities.canRead,
  })
  const branchAccessQuery = useMemberBranchAccess(memberId, {
    enabled: open && Boolean(memberId) && capabilities.canRead,
  })
  const invitationsQuery = useInvitationsList(
    memberId ? { member_id: memberId, limit: 10, offset: 0 } : undefined,
    { enabled: open && Boolean(memberId) && capabilities.canRead },
  )
  const revokeRoleMutation = useRevokeMemberRole()

  const member = detailQuery.data

  async function handleQuickRevokeRole(
    targetMember: InstituteMemberDetail,
    roleId: string,
    roleName: string,
  ) {
    try {
      await revokeRoleMutation.mutateAsync({
        memberId: targetMember.id,
        roleId,
      })
      toast.success(`Removed ${roleName} from ${formatMemberFullName(targetMember)}`)
    } catch (error) {
      toast.error(getMemberErrorMessage(error, "Couldn't remove role."))
    }
  }

  const notificationPrefs = member
    ? extractNotificationPreferences(member.notification_preferences)
    : null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        <SheetHeader className="border-b pb-4">
          {detailQuery.isPending ? (
            <div className="space-y-2 pr-8">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          ) : member ? (
            <div className="space-y-2 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>{formatMemberFullName(member)}</SheetTitle>
                <MemberStatusBadge status={member.status} />
                {member.is_owner ? <OwnerBadge /> : null}
                <CrmAccessBadge
                  hasCrmAccess={member.has_crm_access}
                  authId={member.auth_id}
                />
              </div>
              <SheetDescription>
                {member.email ?? member.phone ?? "No email or phone on file"}
              </SheetDescription>
            </div>
          ) : (
            <div className="pr-8">
              <SheetTitle>Member details</SheetTitle>
              <SheetDescription>
                Profile, roles, branch access, and invitation history.
              </SheetDescription>
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
          {detailQuery.isPending ? (
            <div className="space-y-4">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : detailQuery.isError ? (
            <div className="space-y-3">
              <Alert
                variant="destructive"
                className="border-destructive/30 bg-destructive/5"
              >
                <CircleAlertIcon />
                <AlertDescription>
                  {getMemberErrorMessage(
                    detailQuery.error,
                    "Unable to load member details.",
                  )}
                </AlertDescription>
              </Alert>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void detailQuery.refetch()}
              >
                <RefreshCwIcon />
                Try again
              </Button>
            </div>
          ) : member ? (
            <>
              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  <UserIcon className="size-3.5" />
                  Profile &amp; Contact
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailRow label="Email" value={member.email} />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Phone
                    </p>
                    <p className="flex items-center gap-1.5 text-sm tabular-nums">
                      {member.phone ? (
                        <>
                          <PhoneIcon className="size-3.5 text-muted-foreground" />
                          {member.phone}
                        </>
                      ) : (
                        "—"
                      )}
                    </p>
                  </div>
                  <DetailRow label="Date of birth" value={member.date_of_birth} />
                  <DetailRow label="Gender" value={member.gender} />
                </div>
                <DetailRow label="Address" value={member.address} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailRow
                    label="Created"
                    value={formatMemberTimestamp(member.created_at)}
                  />
                  <DetailRow
                    label="Last updated"
                    value={formatMemberTimestamp(member.updated_at)}
                  />
                </div>
              </div>

              {notificationPrefs ? (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <h3 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                      Notification preferences
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ["Email", notificationPrefs.email_enabled],
                          ["SMS", notificationPrefs.sms_enabled],
                          ["WhatsApp", notificationPrefs.whatsapp_enabled],
                          ["In-app", notificationPrefs.in_app_enabled],
                          ["Marketing", notificationPrefs.marketing_enabled],
                        ] as const
                      ).map(([label, enabled]) => (
                        <Badge
                          key={label}
                          variant={enabled ? "secondary" : "outline"}
                          className="text-xs"
                        >
                          {label}: {enabled ? "On" : "Off"}
                        </Badge>
                      ))}
                    </div>
                    {notificationPrefs.quiet_hours_start ||
                    notificationPrefs.quiet_hours_end ? (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Quiet hours: {notificationPrefs.quiet_hours_start ?? "—"} –{" "}
                        {notificationPrefs.quiet_hours_end ?? "—"}
                      </p>
                    ) : null}
                  </div>
                </>
              ) : null}

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    <ShieldCheckIcon className="size-3.5" />
                    Roles &amp; Effective Permissions
                  </h3>
                  {capabilities.canManageMemberRoles(member) ? (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => onManageRoles(member)}
                    >
                      Manage roles
                    </Button>
                  ) : null}
                </div>

                {permissionsQuery.isPending ? (
                  <Skeleton className="h-16 w-full" />
                ) : permissionsQuery.isError ? (
                  <p className="text-xs text-destructive">
                    {getMemberErrorMessage(permissionsQuery.error)}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {(permissionsQuery.data?.roles ?? member.roles).length ===
                      0 ? (
                        <span className="text-xs text-muted-foreground">
                          No roles assigned
                        </span>
                      ) : (
                        (permissionsQuery.data?.roles ?? member.roles).map(
                          (role) => (
                            <Badge
                              key={role.id}
                              variant="secondary"
                              className="gap-1 pr-1.5"
                            >
                              <span>{role.name}</span>
                              {role.status !== "active" ? (
                                <span className="text-[10px] opacity-70">
                                  ({role.status})
                                </span>
                              ) : null}
                              {capabilities.canManageMemberRoles(member) ? (
                                <button
                                  type="button"
                                  disabled={revokeRoleMutation.isPending}
                                  aria-label={`Remove ${role.name} role`}
                                  onClick={() =>
                                    void handleQuickRevokeRole(
                                      member,
                                      role.id,
                                      role.name,
                                    )
                                  }
                                  className="rounded-full p-0.5 hover:bg-background/60 disabled:opacity-50"
                                >
                                  <XIcon className="size-3" />
                                </button>
                              ) : null}
                            </Badge>
                          ),
                        )
                      )}
                    </div>

                    {permissionsQuery.data ? (
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">
                          Effective permissions (
                          {permissionsQuery.data.effective_permissions.length})
                        </p>
                        {permissionsQuery.data.effective_permissions.length >
                        0 ? (
                          <div className="flex flex-wrap gap-1">
                            {permissionsQuery.data.effective_permissions.map(
                              (key) => (
                                <Badge
                                  key={key}
                                  variant="outline"
                                  className="font-mono text-[11px]"
                                >
                                  {key}
                                </Badge>
                              ),
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            {member.is_owner
                              ? "Primary owner receives all catalog permissions."
                              : "No active effective permissions."}
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    <Building2Icon className="size-3.5" />
                    Branch Access
                  </h3>
                  {capabilities.canManageMemberBranches(member) ? (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => onManageBranches(member)}
                    >
                      Manage branches
                    </Button>
                  ) : null}
                </div>

                {branchAccessQuery.isPending ? (
                  <Skeleton className="h-14 w-full" />
                ) : branchAccessQuery.isError ? (
                  <p className="text-xs text-destructive">
                    {getMemberErrorMessage(branchAccessQuery.error)}
                  </p>
                ) : branchAccessQuery.data ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <BranchAccessBadge
                        branchAccessType={
                          branchAccessQuery.data.effective_branch_access_type
                        }
                        assignedCount={
                          branchAccessQuery.data.assigned_branch_ids.length
                        }
                      />
                      {branchAccessQuery.data.is_owner &&
                      branchAccessQuery.data.branch_access_type !== "all" ? (
                        <span className="text-xs text-muted-foreground">
                          (Effective all-branch owner override)
                        </span>
                      ) : null}
                    </div>
                    {branchAccessQuery.data.authorized_branches.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {branchAccessQuery.data.authorized_branches.map(
                          (branch) => (
                            <Badge
                              key={branch.id}
                              variant="outline"
                              className="text-xs"
                            >
                              {branch.name} ({branch.code})
                            </Badge>
                          ),
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {member.status === "inactive"
                          ? "Inactive members have no active authorized branches."
                          : "No assigned branches visible."}
                      </p>
                    )}
                  </div>
                ) : (
                  <BranchAccessBadge
                    branchAccessType={member.branch_access_type}
                    assignedCount={member.assigned_branch_ids.length}
                  />
                )}
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    <MailIcon className="size-3.5" />
                    Invitation History
                  </h3>
                  {capabilities.canInviteMember(member) ? (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => onInvite(member)}
                    >
                      <MailIcon />
                      Invite to CRM
                    </Button>
                  ) : null}
                </div>

                {invitationsQuery.isPending ? (
                  <Skeleton className="h-16 w-full" />
                ) : invitationsQuery.isError ? (
                  <p className="text-xs text-destructive">
                    {getMemberErrorMessage(invitationsQuery.error)}
                  </p>
                ) : (invitationsQuery.data?.data.invitations.length ?? 0) ===
                  0 ? (
                  <p className="text-xs text-muted-foreground">
                    No invitations sent to this member yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {invitationsQuery.data?.data.invitations.map(
                      (invitation) => (
                        <div
                          key={invitation.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-foreground">
                                {invitation.email}
                              </span>
                              <InvitationStatusBadge status={invitation.status} />
                            </div>
                            <p className="text-muted-foreground tabular-nums">
                              Sent {formatMemberTimestamp(invitation.sent_at)} ·{" "}
                              {invitation.status === "accepted" &&
                              invitation.accepted_at
                                ? `Accepted ${formatMemberTimestamp(invitation.accepted_at)}`
                                : invitation.status === "revoked" &&
                                    invitation.revoked_at
                                  ? `Revoked ${formatMemberTimestamp(invitation.revoked_at)}`
                                  : `Expires ${formatMemberTimestamp(invitation.expires_at)}`}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {capabilities.canResendInvitation(invitation) ? (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() =>
                                  onInvitationAction(invitation, "resend")
                                }
                              >
                                <RotateCcwIcon />
                                Resend
                              </Button>
                            ) : null}
                            {capabilities.canRevokeInvitation(invitation) ? (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() =>
                                  onInvitationAction(invitation, "revoke")
                                }
                              >
                                Revoke
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                )}
              </div>

              {member.status === "archived" ? (
                <Alert>
                  <ArchiveIcon />
                  <AlertDescription>
                    This member is archived and cannot be edited or reactivated.
                  </AlertDescription>
                </Alert>
              ) : null}
            </>
          ) : null}
        </div>

        {member ? (
          <SheetFooter className="border-t pt-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {capabilities.canInviteMember(member) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onInvite(member)}
                >
                  <MailIcon />
                  Invite
                </Button>
              ) : null}
              {capabilities.canReactivateMember(member) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(member, "reactivate")}
                >
                  <PowerIcon />
                  Reactivate
                </Button>
              ) : null}
              {capabilities.canDeactivateMember(member) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(member, "deactivate")}
                >
                  <PowerIcon />
                  Deactivate
                </Button>
              ) : null}
              {capabilities.canArchiveMember(member) ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onLifecycleAction(member, "archive")}
                >
                  <ArchiveIcon />
                  Archive
                </Button>
              ) : null}
              {capabilities.canEditMember(member) ? (
                <Button
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEdit(member)
                  }}
                >
                  <PencilIcon />
                  Edit profile
                </Button>
              ) : null}
            </div>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
