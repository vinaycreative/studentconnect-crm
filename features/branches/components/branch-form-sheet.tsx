"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon, Loader2Icon } from "lucide-react"
import { useForm } from "react-hook-form"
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"

import { getBranchErrorMessage } from "../errors"
import { useCreateBranch, useUpdateBranch } from "../hooks/use-branch-mutations"
import {
  BRANCH_ADDRESS_MAX_LENGTH,
  BRANCH_CITY_MAX_LENGTH,
  BRANCH_EMAIL_MAX_LENGTH,
  BRANCH_NAME_MAX_LENGTH,
  BRANCH_POSTAL_CODE_MAX_LENGTH,
  BRANCH_STATE_MAX_LENGTH,
  branchFormSchema,
  toCreateBranchPayload,
  toUpdateBranchPayload,
} from "../schema"
import type { BranchFormValues, InstituteBranch } from "../types"
import { BranchStatusBadge, DefaultBranchBadge } from "./branch-status-badge"

type BranchFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  branch?: InstituteBranch | null
}

function getDefaultValues(
  mode: "create" | "edit",
  branch?: InstituteBranch | null
): BranchFormValues {
  if (mode === "edit" && branch) {
    return {
      name: branch.name,
      email: branch.email ?? "",
      phone: branch.phone ?? "",
      address: branch.address ?? "",
      city: branch.city ?? "",
      state: branch.state ?? "",
      postal_code: branch.postal_code ?? "",
    }
  }
  return {
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    postal_code: "",
  }
}

function BranchFormContent({
  mode,
  branch,
  onOpenChange,
}: {
  mode: "create" | "edit"
  branch?: InstituteBranch | null
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const createMutation = useCreateBranch()
  const updateMutation = useUpdateBranch()

  const isPending = createMutation.isPending || updateMutation.isPending
  const isEdit = mode === "edit" && Boolean(branch)

  const form = useForm<BranchFormValues>({
    resolver: zodResolver(branchFormSchema),
    defaultValues: getDefaultValues(mode, branch),
  })

  async function onSubmit(values: BranchFormValues) {
    setSubmitError(null)

    try {
      if (isEdit && branch) {
        const patch = toUpdateBranchPayload(values, branch)
        if (!patch) {
          setSubmitError("Make at least one change before saving.")
          return
        }
        const updated = await updateMutation.mutateAsync({
          branchId: branch.id,
          input: patch,
        })
        toast.success(`Updated ${updated.name}`)
        onOpenChange(false)
        return
      }

      const payload = toCreateBranchPayload(values)
      const created = await createMutation.mutateAsync(payload)
      toast.success(`Created branch ${created.name} (${created.code})`)
      onOpenChange(false)
    } catch (error) {
      const message = getBranchErrorMessage(
        error,
        isEdit ? "Couldn't update branch." : "Couldn't create branch."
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
              {isEdit ? "Edit branch" : "Create branch"}
            </SheetTitle>
            {isEdit && branch ? (
              <>
                <BranchStatusBadge status={branch.status} />
                {branch.is_default ? <DefaultBranchBadge /> : null}
              </>
            ) : null}
          </div>
          <SheetDescription>
            {isEdit && branch
              ? `Branch code ${branch.code} is assigned automatically. Clear any optional field to remove it.`
              : "Add a new branch to this institute. Branch code is assigned automatically."}
          </SheetDescription>
        </div>
      </SheetHeader>

      <form
        id="branch-form"
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-1 flex-col overflow-hidden"
        noValidate
      >
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-2">
          {submitError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <Field data-invalid={form.formState.errors.name ? true : undefined}>
            <FieldLabel htmlFor="branch-name">Branch name</FieldLabel>
            <Input
              id="branch-name"
              maxLength={BRANCH_NAME_MAX_LENGTH}
              placeholder="e.g. College Road Branch"
              aria-invalid={form.formState.errors.name ? true : undefined}
              disabled={isPending}
              {...form.register("name")}
            />
            <FieldError errors={[form.formState.errors.name]} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              data-invalid={form.formState.errors.email ? true : undefined}
            >
              <FieldLabel htmlFor="branch-email">Email</FieldLabel>
              <Input
                id="branch-email"
                type="email"
                maxLength={BRANCH_EMAIL_MAX_LENGTH}
                placeholder="branch@example.com"
                aria-invalid={form.formState.errors.email ? true : undefined}
                disabled={isPending}
                {...form.register("email")}
              />
              <FieldError errors={[form.formState.errors.email]} />
            </Field>

            <Field
              data-invalid={form.formState.errors.phone ? true : undefined}
            >
              <FieldLabel htmlFor="branch-phone">Phone (E.164)</FieldLabel>
              <Input
                id="branch-phone"
                type="tel"
                placeholder="+919876543210"
                className="tabular-nums"
                aria-invalid={form.formState.errors.phone ? true : undefined}
                disabled={isPending}
                {...form.register("phone")}
              />
              <FieldDescription>
                Include country code, e.g. +919876543210
              </FieldDescription>
              <FieldError errors={[form.formState.errors.phone]} />
            </Field>
          </div>

          <Field
            data-invalid={form.formState.errors.address ? true : undefined}
          >
            <FieldLabel htmlFor="branch-address">Address</FieldLabel>
            <Textarea
              id="branch-address"
              rows={3}
              maxLength={BRANCH_ADDRESS_MAX_LENGTH}
              placeholder="Street, building or landmark"
              aria-invalid={form.formState.errors.address ? true : undefined}
              disabled={isPending}
              {...form.register("address")}
            />
            <FieldError errors={[form.formState.errors.address]} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              data-invalid={form.formState.errors.city ? true : undefined}
            >
              <FieldLabel htmlFor="branch-city">City</FieldLabel>
              <Input
                id="branch-city"
                maxLength={BRANCH_CITY_MAX_LENGTH}
                placeholder="Nashik"
                aria-invalid={form.formState.errors.city ? true : undefined}
                disabled={isPending}
                {...form.register("city")}
              />
              <FieldError errors={[form.formState.errors.city]} />
            </Field>

            <Field
              data-invalid={form.formState.errors.state ? true : undefined}
            >
              <FieldLabel htmlFor="branch-state">State</FieldLabel>
              <Input
                id="branch-state"
                maxLength={BRANCH_STATE_MAX_LENGTH}
                placeholder="Maharashtra"
                aria-invalid={form.formState.errors.state ? true : undefined}
                disabled={isPending}
                {...form.register("state")}
              />
              <FieldError errors={[form.formState.errors.state]} />
            </Field>

            <Field
              data-invalid={
                form.formState.errors.postal_code ? true : undefined
              }
            >
              <FieldLabel htmlFor="branch-postal-code">Postal code</FieldLabel>
              <Input
                id="branch-postal-code"
                maxLength={BRANCH_POSTAL_CODE_MAX_LENGTH}
                placeholder="422005"
                className="tabular-nums"
                aria-invalid={
                  form.formState.errors.postal_code ? true : undefined
                }
                disabled={isPending}
                {...form.register("postal_code")}
              />
              <FieldError errors={[form.formState.errors.postal_code]} />
            </Field>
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
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2Icon className="animate-spin" /> : null}
              {isEdit ? "Save changes" : "Create branch"}
            </Button>
          </div>
        </SheetFooter>
      </form>
    </>
  )
}

export function BranchFormSheet({
  open,
  onOpenChange,
  mode,
  branch,
}: BranchFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        {open ? (
          <BranchFormContent
            key={`${mode}-${branch?.id ?? "new"}`}
            mode={mode}
            branch={branch}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
