"use client"

import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon, Loader2Icon, LockIcon, ShieldCheckIcon } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"

import { getRoleErrorMessage } from "../errors"
import {
  useCreateRole,
  useReplaceRolePermissions,
  useUpdateRole,
} from "../hooks/use-role-mutations"
import type { RoleCapabilities } from "../permissions"
import {
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_NAME_MAX_LENGTH,
  roleFormSchema,
  toCreateRolePayload,
  toUpdateRolePlan,
} from "../schema"
import type {
  InstituteRoleWithPermissions,
  PermissionModuleGroup,
  RoleFormValues,
} from "../types"
import { PermissionCatalogSelector } from "./permission-catalog-selector"
import { RoleStatusBadge, RoleTypeBadge } from "./role-status-badge"

type RoleFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  role?: InstituteRoleWithPermissions | null
  catalogModules: readonly PermissionModuleGroup[]
  isCatalogLoading: boolean
  isCatalogError: boolean
  onRetryCatalog?: () => void
  capabilities: RoleCapabilities
}

function getDefaultValues(
  mode: "create" | "edit",
  role?: InstituteRoleWithPermissions | null
): RoleFormValues {
  if (mode === "edit" && role) {
    return {
      name: role.name,
      description: role.description ?? "",
      status: role.status === "inactive" ? "inactive" : "active",
      permission_ids: role.permissions.map((perm) => perm.id),
    }
  }
  return {
    name: "",
    description: "",
    status: "active",
    permission_ids: [],
  }
}

function RoleFormContent({
  mode,
  role,
  catalogModules,
  isCatalogLoading,
  isCatalogError,
  onRetryCatalog,
  capabilities,
  onOpenChange,
}: {
  mode: "create" | "edit"
  role?: InstituteRoleWithPermissions | null
  catalogModules: readonly PermissionModuleGroup[]
  isCatalogLoading: boolean
  isCatalogError: boolean
  onRetryCatalog?: () => void
  capabilities: RoleCapabilities
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const createMutation = useCreateRole()
  const updateMutation = useUpdateRole()
  const replacePermissionsMutation = useReplaceRolePermissions()

  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    replacePermissionsMutation.isPending

  const isEdit = mode === "edit" && Boolean(role)
  const isPredefined = isEdit && role ? capabilities.isPredefinedRole(role) : false
  const isAdministrator =
    isEdit && role ? capabilities.isAdministratorRole(role) : false
  const isArchived = isEdit && role?.status === "archived"
  const areDetailsLocked = isPredefined || isArchived
  const arePermissionsLocked = isAdministrator || isArchived

  const lockedPermissionIds = useMemo(() => {
    if (!isAdministrator || !role) {
      return undefined
    }
    return new Set(role.permissions.map((perm) => perm.id))
  }, [isAdministrator, role])

  const form = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: getDefaultValues(mode, role),
  })

  const selectedPermissionIds = useWatch({
    control: form.control,
    name: "permission_ids",
  })
  const selectedStatus = useWatch({
    control: form.control,
    name: "status",
  })

  async function onSubmit(values: RoleFormValues) {
    setSubmitError(null)

    if (isAdministrator || isArchived) {
      return
    }

    try {
      if (isEdit && role) {
        const plan = toUpdateRolePlan(values, role, {
          permissionsOnly: isPredefined,
        })

        if (plan.kind === "none") {
          setSubmitError("Make at least one change before saving.")
          return
        }

        if (plan.kind === "permissions_only") {
          const updated = await replacePermissionsMutation.mutateAsync({
            roleId: role.id,
            input: plan.payload,
          })
          toast.success(`Updated permissions for ${updated.name}`)
          onOpenChange(false)
          return
        }

        const updated = await updateMutation.mutateAsync({
          roleId: role.id,
          input: plan.payload,
        })
        toast.success(`Updated role ${updated.name}`)
        onOpenChange(false)
        return
      }

      const payload = toCreateRolePayload(values)
      const created = await createMutation.mutateAsync(payload)
      toast.success(`Created role ${created.name}`)
      onOpenChange(false)
    } catch (error) {
      const message = getRoleErrorMessage(
        error,
        isEdit ? "Couldn't update role." : "Couldn't create role."
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <SheetHeader className="border-b pb-4">
        <div className="space-y-1.5 pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle>
              {!isEdit
                ? "Create custom role"
                : isPredefined
                  ? "Customize role permissions"
                  : "Edit custom role"}
            </SheetTitle>
            {isEdit && role ? (
              <>
                <RoleStatusBadge status={role.status} />
                <RoleTypeBadge systemKey={role.system_key} />
              </>
            ) : null}
          </div>
          <SheetDescription>
            {!isEdit
              ? "Define a custom role and select the permissions it grants across modules."
              : isAdministrator
                ? "Administrator permissions are protected and cannot be removed."
                : isPredefined
                  ? "Predefined system role names and lifecycle status are protected; customize assigned permissions below."
                  : "Update role details, operational status, or assigned permissions."}
          </SheetDescription>
        </div>
      </SheetHeader>

      <form
        id="role-form"
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-1 flex-col overflow-hidden"
        noValidate
      >
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-2">
          {submitError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          {isAdministrator ? (
            <Alert>
              <LockIcon />
              <AlertDescription>
                Administrator is a protected system role. Its permissions cannot
                be removed.
              </AlertDescription>
            </Alert>
          ) : isPredefined && role ? (
            <Alert>
              <ShieldCheckIcon />
              <AlertDescription>
                System role <code>{role.system_key}</code> cannot be renamed,
                deactivated, or archived. Changes here update its permissions.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              data-invalid={form.formState.errors.name ? true : undefined}
              className={isEdit && !isPredefined ? undefined : "sm:col-span-2"}
            >
              <FieldLabel htmlFor="role-name">Role name</FieldLabel>
              <Input
                id="role-name"
                maxLength={ROLE_NAME_MAX_LENGTH}
                placeholder="e.g. Admissions Coordinator"
                aria-invalid={form.formState.errors.name ? true : undefined}
                disabled={isPending || areDetailsLocked}
                {...form.register("name")}
              />
              <FieldError errors={[form.formState.errors.name]} />
            </Field>

            {isEdit && !isPredefined ? (
              <Field>
                <FieldLabel htmlFor="role-status">Status</FieldLabel>
                <Select
                  value={selectedStatus}
                  disabled={isPending || areDetailsLocked}
                  onValueChange={(value) => {
                    if (value === "active" || value === "inactive") {
                      form.setValue("status", value, { shouldDirty: true })
                    }
                  }}
                >
                  <SelectTrigger id="role-status" className="w-full">
                    <SelectValue>
                      {selectedStatus === "inactive" ? "Inactive" : "Active"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
                <FieldDescription>
                  Inactive roles stop granting permissions until reactivated.
                </FieldDescription>
              </Field>
            ) : null}
          </div>

          <Field
            data-invalid={form.formState.errors.description ? true : undefined}
          >
            <FieldLabel htmlFor="role-description">Description</FieldLabel>
            <Textarea
              id="role-description"
              rows={2}
              maxLength={ROLE_DESCRIPTION_MAX_LENGTH}
              placeholder="Optional summary of responsibilities"
              aria-invalid={
                form.formState.errors.description ? true : undefined
              }
              disabled={isPending || areDetailsLocked}
              {...form.register("description")}
            />
            {isEdit && !isPredefined ? (
              <FieldDescription>
                Clear the description to remove it.
              </FieldDescription>
            ) : null}
            <FieldError errors={[form.formState.errors.description]} />
          </Field>

          <div className="space-y-2">
            <div>
              <p className="text-sm font-medium">Permissions</p>
              <p className="text-xs text-muted-foreground">
                Select or deselect permissions individually or by module.
              </p>
            </div>

            {isCatalogLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-28 w-full" />
              </div>
            ) : isCatalogError ? (
              <Alert
                variant="destructive"
                className="border-destructive/30 bg-destructive/5"
              >
                <CircleAlertIcon />
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                  <span>Unable to load the permission catalog.</span>
                  {onRetryCatalog ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={onRetryCatalog}
                    >
                      Try again
                    </Button>
                  ) : null}
                </AlertDescription>
              </Alert>
            ) : (
              <PermissionCatalogSelector
                modules={catalogModules}
                selectedIds={selectedPermissionIds}
                onChange={(nextIds) =>
                  form.setValue("permission_ids", nextIds, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
                disabled={isPending || arePermissionsLocked}
                canAssignPermissionKey={capabilities.canAssignPermissionKey}
                lockedSelectedIds={lockedPermissionIds}
              />
            )}
          </div>
        </div>

        <SheetFooter className="border-t pt-4">
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              {isAdministrator || isArchived ? "Close" : "Cancel"}
            </Button>
            {!isAdministrator && !isArchived ? (
              <Button
                type="submit"
                disabled={isPending || isCatalogLoading || isCatalogError}
              >
                {isPending ? <Loader2Icon className="animate-spin" /> : null}
                {isEdit
                  ? isPredefined
                    ? "Save permissions"
                    : "Save changes"
                  : "Create role"}
              </Button>
            ) : null}
          </div>
        </SheetFooter>
      </form>
    </>
  )
}

export function RoleFormSheet({
  open,
  onOpenChange,
  mode,
  role,
  catalogModules,
  isCatalogLoading,
  isCatalogError,
  onRetryCatalog,
  capabilities,
}: RoleFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        {open ? (
          <RoleFormContent
            key={`${mode}-${role?.id ?? "new"}-${role?.updated_at ?? ""}`}
            mode={mode}
            role={role}
            catalogModules={catalogModules}
            isCatalogLoading={isCatalogLoading}
            isCatalogError={isCatalogError}
            onRetryCatalog={onRetryCatalog}
            capabilities={capabilities}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
