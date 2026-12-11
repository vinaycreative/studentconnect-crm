import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"

import type {
  ClassroomAmenities,
  ClassroomAmenitiesFormValues,
  ClassroomBooleanAmenityKey,
  ClassroomBooleanTriState,
  ClassroomFormValues,
  CreateClassroomInput,
  InstituteClassroom,
  UpdateClassroomInput,
} from "./types"

export const CLASSROOM_STATUSES = ["active", "inactive", "archived"] as const

export const CLASSROOM_SEATING_TYPES = [
  "desks",
  "chairs",
  "benches",
  "lab_stations",
  "auditorium",
  "mixed",
] as const

export const CLASSROOM_BOOLEAN_AMENITY_KEYS: readonly ClassroomBooleanAmenityKey[] =
  [
    "has_projector",
    "has_smart_board",
    "has_whiteboard",
    "has_ac",
    "has_audio_system",
    "has_wifi",
    "has_recording_setup",
    "is_wheelchair_accessible",
  ] as const

export const CLASSROOM_NAME_MAX_LENGTH = 160
export const CLASSROOM_CAPACITY_MIN = 1
export const CLASSROOM_CAPACITY_MAX = 100000
export const CLASSROOM_DESCRIPTION_MAX_LENGTH = 4000
export const CLASSROOM_AMENITY_NOTES_MAX_LENGTH = 500
export const CLASSROOM_EQUIPMENT_MAX_ITEMS = 30
export const CLASSROOM_EQUIPMENT_ITEM_MAX_LENGTH = 60
export const CLASSROOM_SEARCH_MAX_LENGTH = 120
export const CLASSROOM_DEFAULT_PAGE_LIMIT = 50
export const CLASSROOM_MAX_PAGE_LIMIT = 100

export const classroomStatusSchema = z.enum(CLASSROOM_STATUSES)
export const classroomSeatingTypeSchema = z.enum(CLASSROOM_SEATING_TYPES)

const classroomNamePayloadSchema = z
  .string()
  .trim()
  .min(1, "Enter a classroom name")
  .max(
    CLASSROOM_NAME_MAX_LENGTH,
    `Keep classroom name under ${CLASSROOM_NAME_MAX_LENGTH} characters`
  )

const classroomCapacityPayloadSchema = z
  .number()
  .int("Capacity must be a whole number")
  .min(
    CLASSROOM_CAPACITY_MIN,
    `Capacity must be at least ${CLASSROOM_CAPACITY_MIN}`
  )
  .max(
    CLASSROOM_CAPACITY_MAX,
    `Capacity cannot exceed ${CLASSROOM_CAPACITY_MAX.toLocaleString()}`
  )
  .nullable()

const classroomDescriptionPayloadSchema = z
  .string()
  .trim()
  .min(1, "Description cannot be blank; omit or pass null instead")
  .max(
    CLASSROOM_DESCRIPTION_MAX_LENGTH,
    `Keep description under ${CLASSROOM_DESCRIPTION_MAX_LENGTH} characters`
  )
  .nullable()

const classroomEquipmentItemPayloadSchema = z
  .string()
  .trim()
  .min(1, "Equipment names cannot be empty")
  .max(
    CLASSROOM_EQUIPMENT_ITEM_MAX_LENGTH,
    `Keep each equipment name under ${CLASSROOM_EQUIPMENT_ITEM_MAX_LENGTH} characters`
  )

const classroomEquipmentPayloadSchema = z
  .array(classroomEquipmentItemPayloadSchema)
  .max(
    CLASSROOM_EQUIPMENT_MAX_ITEMS,
    `List at most ${CLASSROOM_EQUIPMENT_MAX_ITEMS} equipment items`
  )
  .superRefine((items, ctx) => {
    const seen = new Set<string>()
    for (let index = 0; index < items.length; index += 1) {
      const normalized = items[index].trim().toLowerCase()
      if (seen.has(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate equipment item "${items[index].trim()}" (case-insensitive)`,
          path: [index],
        })
      } else {
        seen.add(normalized)
      }
    }
  })

const classroomAmenityNotesPayloadSchema = z
  .string()
  .trim()
  .min(1, "Amenity notes cannot be blank; omit or pass null instead")
  .max(
    CLASSROOM_AMENITY_NOTES_MAX_LENGTH,
    `Keep amenity notes under ${CLASSROOM_AMENITY_NOTES_MAX_LENGTH} characters`
  )
  .nullable()

export const classroomAmenitiesPayloadSchema = z
  .object({
    has_projector: z.boolean().optional(),
    has_smart_board: z.boolean().optional(),
    has_whiteboard: z.boolean().optional(),
    has_ac: z.boolean().optional(),
    has_audio_system: z.boolean().optional(),
    has_wifi: z.boolean().optional(),
    has_recording_setup: z.boolean().optional(),
    is_wheelchair_accessible: z.boolean().optional(),
    seating_type: classroomSeatingTypeSchema.nullable().optional(),
    equipment: classroomEquipmentPayloadSchema.optional(),
    notes: classroomAmenityNotesPayloadSchema.optional(),
  })
  .strict()

export const classroomAmenitiesResponseSchema = z.object({
  has_projector: z.boolean().optional(),
  has_smart_board: z.boolean().optional(),
  has_whiteboard: z.boolean().optional(),
  has_ac: z.boolean().optional(),
  has_audio_system: z.boolean().optional(),
  has_wifi: z.boolean().optional(),
  has_recording_setup: z.boolean().optional(),
  is_wheelchair_accessible: z.boolean().optional(),
  seating_type: classroomSeatingTypeSchema.nullable().optional(),
  equipment: z.array(z.string()).optional(),
  notes: z.string().nullable().optional(),
})

export const classroomBranchSummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1),
  name: z.string().min(1),
  status: classroomStatusSchema,
})

export const instituteClassroomSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  branch_id: z.string().uuid(),
  code: z.string().min(1),
  name: z.string(),
  capacity: z.number().int().nullable(),
  description: z.string().nullable(),
  amenities: classroomAmenitiesResponseSchema,
  status: classroomStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
  branch: classroomBranchSummarySchema,
})

export const classroomPaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const classroomsListResponseSchema = z.object({
  data: z.object({
    classrooms: z.array(instituteClassroomSchema),
  }),
  pagination: classroomPaginationSchema,
})

export const classroomDetailResponseSchema = apiDataEnvelopeSchema(
  z.object({
    classroom: instituteClassroomSchema,
  })
)

export const listClassroomsParamsSchema = z
  .object({
    search: z.string().trim().max(CLASSROOM_SEARCH_MAX_LENGTH).optional(),
    branch_id: z.string().uuid().optional(),
    status: classroomStatusSchema.optional(),
    include_archived: z.boolean().optional(),
    limit: z.number().int().min(1).max(CLASSROOM_MAX_PAGE_LIMIT).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()

export const createClassroomPayloadSchema = z
  .object({
    branch_id: z.string().uuid("Select an accessible active branch"),
    name: classroomNamePayloadSchema,
    capacity: classroomCapacityPayloadSchema.optional(),
    description: classroomDescriptionPayloadSchema.optional(),
    amenities: classroomAmenitiesPayloadSchema.optional(),
  })
  .strict()

export const updateClassroomPayloadSchema = z
  .object({
    name: classroomNamePayloadSchema.optional(),
    capacity: classroomCapacityPayloadSchema.optional(),
    description: classroomDescriptionPayloadSchema.optional(),
    amenities: classroomAmenitiesPayloadSchema.optional(),
  })
  .strict()
  .refine((values) => Object.keys(values).length > 0, {
    message: "At least one field must be updated",
  })

const triStateSchema = z.enum(["unset", "yes", "no"])

export const classroomAmenitiesFormSchema = z.object({
  has_projector: triStateSchema,
  has_smart_board: triStateSchema,
  has_whiteboard: triStateSchema,
  has_ac: triStateSchema,
  has_audio_system: triStateSchema,
  has_wifi: triStateSchema,
  has_recording_setup: triStateSchema,
  is_wheelchair_accessible: triStateSchema,
  seating_type: z.union([classroomSeatingTypeSchema, z.literal("")]),
  equipment: classroomEquipmentPayloadSchema,
  notes: z
    .string()
    .trim()
    .max(
      CLASSROOM_AMENITY_NOTES_MAX_LENGTH,
      `Keep amenity notes under ${CLASSROOM_AMENITY_NOTES_MAX_LENGTH} characters`
    ),
})

export const classroomFormSchema = z.object({
  branch_id: z.string().uuid("Select an accessible active branch"),
  name: classroomNamePayloadSchema,
  capacity: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^\d+$/.test(value),
      "Capacity must be a positive whole number"
    )
    .refine((value) => {
      if (value === "") {
        return true
      }
      const parsed = Number(value)
      return (
        Number.isSafeInteger(parsed) &&
        parsed >= CLASSROOM_CAPACITY_MIN &&
        parsed <= CLASSROOM_CAPACITY_MAX
      )
    }, `Capacity must be between ${CLASSROOM_CAPACITY_MIN} and ${CLASSROOM_CAPACITY_MAX.toLocaleString()}`),
  description: z
    .string()
    .trim()
    .max(
      CLASSROOM_DESCRIPTION_MAX_LENGTH,
      `Keep description under ${CLASSROOM_DESCRIPTION_MAX_LENGTH} characters`
    ),
  amenities: classroomAmenitiesFormSchema,
})

export function booleanToTriState(
  value: boolean | undefined
): ClassroomBooleanTriState {
  if (value === true) {
    return "yes"
  }
  if (value === false) {
    return "no"
  }
  return "unset"
}

export function triStateToBoolean(
  value: ClassroomBooleanTriState
): boolean | undefined {
  if (value === "yes") {
    return true
  }
  if (value === "no") {
    return false
  }
  return undefined
}

export function toClassroomAmenitiesFormValues(
  amenities?: ClassroomAmenities | null
): ClassroomAmenitiesFormValues {
  return {
    has_projector: booleanToTriState(amenities?.has_projector),
    has_smart_board: booleanToTriState(amenities?.has_smart_board),
    has_whiteboard: booleanToTriState(amenities?.has_whiteboard),
    has_ac: booleanToTriState(amenities?.has_ac),
    has_audio_system: booleanToTriState(amenities?.has_audio_system),
    has_wifi: booleanToTriState(amenities?.has_wifi),
    has_recording_setup: booleanToTriState(amenities?.has_recording_setup),
    is_wheelchair_accessible: booleanToTriState(
      amenities?.is_wheelchair_accessible
    ),
    seating_type: amenities?.seating_type ?? "",
    equipment: amenities?.equipment ? [...amenities.equipment] : [],
    notes: amenities?.notes ?? "",
  }
}

export function validateNewEquipmentItem(
  candidate: string,
  existing: readonly string[]
): { valid: true; normalized: string } | { valid: false; message: string } {
  const trimmed = candidate.trim()
  if (trimmed.length === 0) {
    return { valid: false, message: "Enter an equipment name before adding." }
  }
  if (trimmed.length > CLASSROOM_EQUIPMENT_ITEM_MAX_LENGTH) {
    return {
      valid: false,
      message: `Equipment name must be at most ${CLASSROOM_EQUIPMENT_ITEM_MAX_LENGTH} characters.`,
    }
  }
  if (existing.length >= CLASSROOM_EQUIPMENT_MAX_ITEMS) {
    return {
      valid: false,
      message: `You can add at most ${CLASSROOM_EQUIPMENT_MAX_ITEMS} equipment items.`,
    }
  }
  const lower = trimmed.toLowerCase()
  if (existing.some((item) => item.trim().toLowerCase() === lower)) {
    return {
      valid: false,
      message: `"${trimmed}" is already in the equipment list.`,
    }
  }
  return { valid: true, normalized: trimmed }
}

function toAmenitiesPayload(
  formAmenities: ClassroomAmenitiesFormValues,
  initialAmenities?: ClassroomAmenities | null
): ClassroomAmenities {
  const payload: ClassroomAmenities = {}

  for (const key of CLASSROOM_BOOLEAN_AMENITY_KEYS) {
    const resolved = triStateToBoolean(formAmenities[key])
    if (resolved !== undefined) {
      payload[key] = resolved
    }
  }

  if (formAmenities.seating_type) {
    payload.seating_type = formAmenities.seating_type
  } else if (
    initialAmenities?.seating_type !== undefined &&
    initialAmenities?.seating_type !== null
  ) {
    payload.seating_type = null
  }

  const normalizedEquipment = formAmenities.equipment.map((item) => item.trim())
  if (normalizedEquipment.length > 0) {
    payload.equipment = normalizedEquipment
  } else if ((initialAmenities?.equipment?.length ?? 0) > 0) {
    payload.equipment = []
  }

  const trimmedNotes = formAmenities.notes.trim()
  if (trimmedNotes.length > 0) {
    payload.notes = trimmedNotes
  } else if (
    initialAmenities?.notes !== undefined &&
    initialAmenities?.notes !== null &&
    initialAmenities.notes.trim().length > 0
  ) {
    payload.notes = null
  }

  return classroomAmenitiesPayloadSchema.parse(payload)
}

function canonicalizeAmenitiesForDiff(
  amenities?: ClassroomAmenities | null
): Record<string, unknown> {
  const normalized: Record<string, unknown> = {}

  for (const key of CLASSROOM_BOOLEAN_AMENITY_KEYS) {
    const value = amenities?.[key]
    if (typeof value === "boolean") {
      normalized[key] = value
    }
  }

  if (amenities?.seating_type) {
    normalized.seating_type = amenities.seating_type
  }

  if (amenities?.equipment && amenities.equipment.length > 0) {
    normalized.equipment = amenities.equipment.map((item) => item.trim())
  }

  const trimmedNotes = amenities?.notes?.trim()
  if (trimmedNotes) {
    normalized.notes = trimmedNotes
  }

  return normalized
}

export function areClassroomAmenitiesEqual(
  a?: ClassroomAmenities | null,
  b?: ClassroomAmenities | null
): boolean {
  const left = canonicalizeAmenitiesForDiff(a)
  const right = canonicalizeAmenitiesForDiff(b)
  const leftKeys = Object.keys(left)
  const rightKeys = Object.keys(right)

  if (leftKeys.length !== rightKeys.length) {
    return false
  }

  for (const key of leftKeys) {
    if (key === "equipment") {
      const leftList = left.equipment as string[] | undefined
      const rightList = right.equipment as string[] | undefined
      if (!leftList || !rightList || leftList.length !== rightList.length) {
        return false
      }
      for (let i = 0; i < leftList.length; i += 1) {
        if (leftList[i] !== rightList[i]) {
          return false
        }
      }
      continue
    }

    if (left[key] !== right[key]) {
      return false
    }
  }

  return true
}

export function toCreateClassroomPayload(
  values: ClassroomFormValues
): CreateClassroomInput {
  const trimmedCapacity = values.capacity.trim()
  const trimmedDescription = values.description.trim()
  const amenities = toAmenitiesPayload(values.amenities)

  return createClassroomPayloadSchema.parse({
    branch_id: values.branch_id,
    name: values.name.trim(),
    ...(trimmedCapacity.length > 0
      ? { capacity: Number(trimmedCapacity) }
      : {}),
    ...(trimmedDescription.length > 0
      ? { description: trimmedDescription }
      : {}),
    amenities,
  })
}

export type UpdateClassroomPatchResult =
  | { kind: "no_changes" }
  | { kind: "valid"; payload: UpdateClassroomInput }

export function buildUpdateClassroomPatch(
  values: ClassroomFormValues,
  initial: InstituteClassroom
): UpdateClassroomPatchResult {
  const patch: UpdateClassroomInput = {}

  const nextName = values.name.trim()
  if (nextName !== initial.name.trim()) {
    patch.name = nextName
  }

  const trimmedCapacity = values.capacity.trim()
  const nextCapacity =
    trimmedCapacity.length > 0 ? Number(trimmedCapacity) : null
  if (nextCapacity !== initial.capacity) {
    patch.capacity = nextCapacity
  }

  const nextDescription = values.description.trim()
  const initialDescription = initial.description?.trim() ?? ""
  if (nextDescription !== initialDescription) {
    patch.description = nextDescription.length > 0 ? nextDescription : null
  }

  const nextAmenities = toAmenitiesPayload(values.amenities, initial.amenities)
  if (!areClassroomAmenitiesEqual(nextAmenities, initial.amenities)) {
    patch.amenities = nextAmenities
  }

  if (Object.keys(patch).length === 0) {
    return { kind: "no_changes" }
  }

  return {
    kind: "valid",
    payload: updateClassroomPayloadSchema.parse(patch),
  }
}
