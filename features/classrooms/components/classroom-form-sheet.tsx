"use client"

import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  CircleAlertIcon,
  Loader2Icon,
  MapPinIcon,
  PlusIcon,
  XIcon,
} from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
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
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import type { BranchSummary } from "@/features/institutes"
import { cn } from "@/lib/utils"

import {
  getClassroomErrorMessage,
  isClassroomBranchError,
  isClassroomConflictError,
  isInvalidClassroomAmenitiesError,
} from "../errors"
import {
  useCreateClassroom,
  useUpdateClassroom,
} from "../hooks/use-classroom-mutations"
import {
  CLASSROOM_AMENITY_NOTES_MAX_LENGTH,
  CLASSROOM_BOOLEAN_AMENITY_KEYS,
  CLASSROOM_CAPACITY_MAX,
  CLASSROOM_CAPACITY_MIN,
  CLASSROOM_DESCRIPTION_MAX_LENGTH,
  CLASSROOM_EQUIPMENT_ITEM_MAX_LENGTH,
  CLASSROOM_EQUIPMENT_MAX_ITEMS,
  CLASSROOM_NAME_MAX_LENGTH,
  CLASSROOM_SEATING_TYPES,
  buildUpdateClassroomPatch,
  classroomFormSchema,
  toClassroomAmenitiesFormValues,
  toCreateClassroomPayload,
  validateNewEquipmentItem,
} from "../schema"
import type {
  ClassroomBooleanTriState,
  ClassroomFormValues,
  ClassroomSeatingType,
  InstituteClassroom,
} from "../types"
import {
  CLASSROOM_BOOLEAN_AMENITY_META,
  CLASSROOM_SEATING_TYPE_LABELS,
  ClassroomCodeBadge,
  ClassroomStatusBadge,
} from "./classroom-status-badge"

type ClassroomFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  classroom?: InstituteClassroom | null
  activeAccessibleBranches: readonly BranchSummary[]
  selectedBranchId: string | null
}

const TRI_STATE_OPTIONS: ReadonlyArray<{
  value: ClassroomBooleanTriState
  label: string
}> = [
  { value: "unset", label: "Unset" },
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
]

function resolveInitialBranchId(
  activeAccessibleBranches: readonly BranchSummary[],
  selectedBranchId: string | null
): string {
  if (
    selectedBranchId &&
    activeAccessibleBranches.some((branch) => branch.id === selectedBranchId)
  ) {
    return selectedBranchId
  }
  const defaultBranch = activeAccessibleBranches.find(
    (branch) => branch.is_default
  )
  if (defaultBranch) {
    return defaultBranch.id
  }
  if (activeAccessibleBranches.length === 1) {
    return activeAccessibleBranches[0].id
  }
  return ""
}

function getDefaultValues(
  mode: "create" | "edit",
  activeAccessibleBranches: readonly BranchSummary[],
  selectedBranchId: string | null,
  classroom?: InstituteClassroom | null
): ClassroomFormValues {
  if (mode === "edit" && classroom) {
    return {
      branch_id: classroom.branch_id,
      name: classroom.name,
      capacity: classroom.capacity !== null ? String(classroom.capacity) : "",
      description: classroom.description ?? "",
      amenities: toClassroomAmenitiesFormValues(classroom.amenities),
    }
  }

  return {
    branch_id: resolveInitialBranchId(
      activeAccessibleBranches,
      selectedBranchId
    ),
    name: "",
    capacity: "",
    description: "",
    amenities: toClassroomAmenitiesFormValues(null),
  }
}

function ClassroomFormContent({
  mode,
  classroom,
  activeAccessibleBranches,
  selectedBranchId,
  onOpenChange,
}: {
  mode: "create" | "edit"
  classroom?: InstituteClassroom | null
  activeAccessibleBranches: readonly BranchSummary[]
  selectedBranchId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [equipmentDraft, setEquipmentDraft] = useState("")
  const [equipmentDraftError, setEquipmentDraftError] = useState<string | null>(
    null
  )

  const createMutation = useCreateClassroom()
  const updateMutation = useUpdateClassroom()

  const isPending = createMutation.isPending || updateMutation.isPending
  const isEdit = mode === "edit" && Boolean(classroom)
  const hasCreateBranch = activeAccessibleBranches.length > 0

  const form = useForm<ClassroomFormValues>({
    resolver: zodResolver(classroomFormSchema),
    defaultValues: getDefaultValues(
      mode,
      activeAccessibleBranches,
      selectedBranchId,
      classroom
    ),
  })

  const watchedBranchId = useWatch({
    control: form.control,
    name: "branch_id",
  })
  const watchedEquipment = useWatch({
    control: form.control,
    name: "amenities.equipment",
  })

  const selectedBranchLabel = useMemo(() => {
    const found = activeAccessibleBranches.find(
      (branch) => branch.id === watchedBranchId
    )
    if (!found) {
      return "Select an active branch"
    }
    return `${found.name} (${found.code})`
  }, [activeAccessibleBranches, watchedBranchId])

  function handleAddEquipment() {
    const current = form.getValues("amenities.equipment")
    const result = validateNewEquipmentItem(equipmentDraft, current)
    if (!result.valid) {
      setEquipmentDraftError(result.message)
      return
    }
    form.setValue("amenities.equipment", [...current, result.normalized], {
      shouldDirty: true,
      shouldValidate: true,
    })
    setEquipmentDraft("")
    setEquipmentDraftError(null)
  }

  function handleRemoveEquipment(index: number) {
    const current = form.getValues("amenities.equipment")
    form.setValue(
      "amenities.equipment",
      current.filter((_, itemIndex) => itemIndex !== index),
      { shouldDirty: true, shouldValidate: true }
    )
    setEquipmentDraftError(null)
  }

  async function onSubmit(values: ClassroomFormValues) {
    setSubmitError(null)
    form.clearErrors()

    try {
      if (isEdit && classroom) {
        const patchResult = buildUpdateClassroomPatch(values, classroom)
        if (patchResult.kind === "no_changes") {
          setSubmitError("Make at least one change before saving.")
          return
        }
        const updated = await updateMutation.mutateAsync({
          classroomId: classroom.id,
          input: patchResult.payload,
        })
        toast.success(`Updated "${updated.name}" (${updated.code})`)
        onOpenChange(false)
        return
      }

      const payload = toCreateClassroomPayload(values)
      const created = await createMutation.mutateAsync(payload)
      toast.success(`Created "${created.name}" (${created.code})`)
      onOpenChange(false)
    } catch (error) {
      const message = getClassroomErrorMessage(
        error,
        isEdit ? "Couldn't update classroom." : "Couldn't create classroom."
      )
      if (isClassroomConflictError(error)) {
        form.setError("name", { type: "server", message })
        form.setFocus("name")
      } else if (isInvalidClassroomAmenitiesError(error)) {
        form.setError("amenities", { type: "server", message })
      } else if (!isEdit && isClassroomBranchError(error)) {
        form.setError("branch_id", { type: "server", message })
      }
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
              {isEdit ? "Edit classroom" : "Create classroom"}
            </SheetTitle>
            {isEdit && classroom ? (
              <>
                <ClassroomCodeBadge code={classroom.code} />
                <ClassroomStatusBadge status={classroom.status} />
              </>
            ) : null}
          </div>
          <SheetDescription>
            {isEdit
              ? "Update room details, capacity, seating arrangement, and structured amenities. Branch ownership and generated codes cannot be changed."
              : "Add a physical teaching room to an accessible active branch. A unique classroom code is automatically generated on creation."}
          </SheetDescription>
        </div>
      </SheetHeader>

      <form
        id="classroom-form"
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-1 flex-col overflow-hidden"
        noValidate
      >
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
          {submitError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          {!isEdit && !hasCreateBranch ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>
                No accessible active branch is available. Activate an authorized
                branch before creating classrooms.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-4">
            {isEdit && classroom ? (
              <div className="space-y-1.5 rounded-lg border bg-muted/20 p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Branch (immutable)
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="gap-1">
                    <MapPinIcon className="size-3" />
                    {classroom.branch.name} ({classroom.branch.code})
                  </Badge>
                  {classroom.branch.status !== "active" ? (
                    <ClassroomStatusBadge status={classroom.branch.status} />
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">
                  Classrooms belong to a single branch and cannot be moved after
                  creation.
                </p>
              </div>
            ) : (
              <Field
                data-invalid={form.formState.errors.branch_id ? true : undefined}
              >
                <FieldLabel htmlFor="classroom-branch">Branch</FieldLabel>
                <Controller
                  control={form.control}
                  name="branch_id"
                  render={({ field }) => (
                    <Select
                      value={field.value || "none"}
                      disabled={isPending || !hasCreateBranch}
                      onValueChange={(value) => {
                        field.onChange(!value || value === "none" ? "" : value)
                      }}
                    >
                      <SelectTrigger
                        id="classroom-branch"
                        aria-invalid={
                          form.formState.errors.branch_id ? true : undefined
                        }
                      >
                        <SelectValue>{selectedBranchLabel}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {activeAccessibleBranches.map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {branch.name} ({branch.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldDescription>
                  Only accessible active branches are eligible. Branch ownership
                  cannot be changed later.
                </FieldDescription>
                <FieldError errors={[form.formState.errors.branch_id]} />
              </Field>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                className="sm:col-span-2"
                data-invalid={form.formState.errors.name ? true : undefined}
              >
                <FieldLabel htmlFor="classroom-name">Classroom name</FieldLabel>
                <Input
                  id="classroom-name"
                  maxLength={CLASSROOM_NAME_MAX_LENGTH}
                  placeholder="e.g. Physics Lab A"
                  aria-invalid={form.formState.errors.name ? true : undefined}
                  disabled={isPending}
                  {...form.register("name")}
                />
                <FieldError errors={[form.formState.errors.name]} />
              </Field>

              <Field
                data-invalid={form.formState.errors.capacity ? true : undefined}
              >
                <FieldLabel htmlFor="classroom-capacity">
                  Capacity (optional)
                </FieldLabel>
                <Input
                  id="classroom-capacity"
                  inputMode="numeric"
                  placeholder="e.g. 40"
                  aria-invalid={
                    form.formState.errors.capacity ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("capacity")}
                />
                <FieldDescription>
                  {CLASSROOM_CAPACITY_MIN}–
                  {CLASSROOM_CAPACITY_MAX.toLocaleString()} seats.
                </FieldDescription>
                <FieldError errors={[form.formState.errors.capacity]} />
              </Field>
            </div>

            <Field
              data-invalid={form.formState.errors.description ? true : undefined}
            >
              <FieldLabel htmlFor="classroom-description">
                Description (optional)
              </FieldLabel>
              <Textarea
                id="classroom-description"
                rows={3}
                maxLength={CLASSROOM_DESCRIPTION_MAX_LENGTH}
                placeholder="Floor location, room purpose, or scheduling notes…"
                aria-invalid={
                  form.formState.errors.description ? true : undefined
                }
                disabled={isPending}
                {...form.register("description")}
              />
              <FieldDescription>
                Up to {CLASSROOM_DESCRIPTION_MAX_LENGTH.toLocaleString()}{" "}
                characters. Leave blank to {isEdit ? "clear" : "omit"}.
              </FieldDescription>
              <FieldError errors={[form.formState.errors.description]} />
            </Field>
          </div>

          <Separator />

          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">
                Amenities, seating &amp; equipment
              </h3>
              <p className="text-xs text-muted-foreground">
                Structured room amenities. Unset flags are omitted rather than
                recorded as unavailable.
              </p>
            </div>

            <Field
              data-invalid={
                form.formState.errors.amenities?.seating_type ? true : undefined
              }
            >
              <FieldLabel htmlFor="classroom-seating-type">
                Seating type (optional)
              </FieldLabel>
              <Controller
                control={form.control}
                name="amenities.seating_type"
                render={({ field }) => (
                  <Select
                    value={field.value || "none"}
                    disabled={isPending}
                    onValueChange={(value) => {
                      field.onChange(
                        !value || value === "none"
                          ? ""
                          : (value as ClassroomSeatingType)
                      )
                    }}
                  >
                    <SelectTrigger id="classroom-seating-type">
                      <SelectValue>
                        {field.value
                          ? CLASSROOM_SEATING_TYPE_LABELS[field.value]
                          : "Not specified"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Not specified</SelectItem>
                      {CLASSROOM_SEATING_TYPES.map((seatingType) => (
                        <SelectItem key={seatingType} value={seatingType}>
                          {CLASSROOM_SEATING_TYPE_LABELS[seatingType]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError
                errors={[form.formState.errors.amenities?.seating_type]}
              />
            </Field>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Room facilities
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {CLASSROOM_BOOLEAN_AMENITY_KEYS.map((key) => {
                  const meta = CLASSROOM_BOOLEAN_AMENITY_META[key]
                  const Icon = meta.icon
                  return (
                    <Controller
                      key={key}
                      control={form.control}
                      name={`amenities.${key}`}
                      render={({ field }) => (
                        <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/20 px-2.5 py-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                            <span className="truncate text-xs font-medium">
                              {meta.label}
                            </span>
                          </div>
                          <div
                            role="group"
                            aria-label={`${meta.label} availability`}
                            className="inline-flex shrink-0 items-center rounded-md border bg-background p-0.5"
                          >
                            {TRI_STATE_OPTIONS.map((option) => {
                              const active = field.value === option.value
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  disabled={isPending}
                                  aria-pressed={active}
                                  aria-label={`Set ${meta.label} to ${option.label}`}
                                  onClick={() => field.onChange(option.value)}
                                  className={cn(
                                    "rounded-xs px-1.5 py-0.5 text-[11px] font-medium transition-colors",
                                    active &&
                                      option.value === "yes" &&
                                      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
                                    active &&
                                      option.value === "no" &&
                                      "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
                                    active &&
                                      option.value === "unset" &&
                                      "bg-muted text-foreground",
                                    !active &&
                                      "text-muted-foreground hover:text-foreground"
                                  )}
                                >
                                  {option.label}
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    />
                  )
                })}
              </div>
            </div>

            <Field
              data-invalid={
                equipmentDraftError ||
                form.formState.errors.amenities?.equipment
                  ? true
                  : undefined
              }
            >
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="classroom-equipment-input">
                  Equipment (optional)
                </FieldLabel>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {watchedEquipment?.length ?? 0}/
                  {CLASSROOM_EQUIPMENT_MAX_ITEMS}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  id="classroom-equipment-input"
                  value={equipmentDraft}
                  onChange={(event) => {
                    setEquipmentDraft(event.target.value)
                    if (equipmentDraftError) {
                      setEquipmentDraftError(null)
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault()
                      handleAddEquipment()
                    }
                  }}
                  maxLength={CLASSROOM_EQUIPMENT_ITEM_MAX_LENGTH}
                  placeholder="e.g. Microscope, Podium, Oscilloscope"
                  disabled={
                    isPending ||
                    (watchedEquipment?.length ?? 0) >=
                      CLASSROOM_EQUIPMENT_MAX_ITEMS
                  }
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    isPending ||
                    (watchedEquipment?.length ?? 0) >=
                      CLASSROOM_EQUIPMENT_MAX_ITEMS
                  }
                  onClick={handleAddEquipment}
                >
                  <PlusIcon />
                  Add
                </Button>
              </div>
              {equipmentDraftError ? (
                <p className="text-xs font-medium text-destructive">
                  {equipmentDraftError}
                </p>
              ) : null}
              <FieldError
                errors={[form.formState.errors.amenities?.equipment]}
              />
              {watchedEquipment && watchedEquipment.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {watchedEquipment.map((item, index) => (
                    <Badge
                      key={`${item}-${index}`}
                      variant="secondary"
                      className="gap-1 pr-1"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRemoveEquipment(index)}
                        aria-label={`Remove ${item}`}
                        className="rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                      >
                        <XIcon className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : null}
              <FieldDescription>
                Up to {CLASSROOM_EQUIPMENT_MAX_ITEMS} unique items (1–
                {CLASSROOM_EQUIPMENT_ITEM_MAX_LENGTH} chars each; case-insensitive
                duplicates rejected).
              </FieldDescription>
            </Field>

            <Field
              data-invalid={
                form.formState.errors.amenities?.notes ? true : undefined
              }
            >
              <FieldLabel htmlFor="classroom-amenity-notes">
                Amenity notes (optional)
              </FieldLabel>
              <Textarea
                id="classroom-amenity-notes"
                rows={2}
                maxLength={CLASSROOM_AMENITY_NOTES_MAX_LENGTH}
                placeholder="e.g. Equipment must be returned after use."
                aria-invalid={
                  form.formState.errors.amenities?.notes ? true : undefined
                }
                disabled={isPending}
                {...form.register("amenities.notes")}
              />
              <FieldDescription>
                Up to {CLASSROOM_AMENITY_NOTES_MAX_LENGTH} characters. Leave
                blank to {isEdit ? "clear" : "omit"}.
              </FieldDescription>
              <FieldError errors={[form.formState.errors.amenities?.notes]} />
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
            <Button
              type="submit"
              disabled={isPending || (!isEdit && !hasCreateBranch)}
            >
              {isPending ? <Loader2Icon className="animate-spin" /> : null}
              {isEdit ? "Save changes" : "Create classroom"}
            </Button>
          </div>
        </SheetFooter>
      </form>
    </>
  )
}

export function ClassroomFormSheet({
  open,
  onOpenChange,
  mode,
  classroom,
  activeAccessibleBranches,
  selectedBranchId,
}: ClassroomFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        {open ? (
          <ClassroomFormContent
            key={`${mode}-${classroom?.id ?? "new"}`}
            mode={mode}
            classroom={classroom}
            activeAccessibleBranches={activeAccessibleBranches}
            selectedBranchId={selectedBranchId}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
