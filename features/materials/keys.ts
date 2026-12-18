import { instituteQueryKeys } from "@/features/institutes/keys"
import type { MaterialListParams } from "./schema"

export const materialQueryKeys = {
  root: (instituteId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "academic-materials"),
  list: (instituteId: string | null | undefined, params: MaterialListParams) => instituteQueryKeys.scoped(instituteId, "academic-materials", "list", params),
  detail: (instituteId: string | null | undefined, materialId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "academic-materials", "detail", materialId ?? null),
} as const
