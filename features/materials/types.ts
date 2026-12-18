import type { z } from "zod"
import type { academicMaterialSchema, materialWithTargetsSchema } from "./schema"

export type AcademicMaterial = z.infer<typeof academicMaterialSchema>
export type AcademicMaterialWithTargets = z.infer<typeof materialWithTargetsSchema>
