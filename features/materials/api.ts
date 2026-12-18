import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"
import { academicMaterialSchema, createMaterialPayloadSchema, listMaterialsParamsSchema, materialDetailResponseSchema, materialMutationResponseSchema, materialsListResponseSchema, setMaterialTargetsPayloadSchema, updateMaterialPayloadSchema } from "./schema"
import type { CreateMaterialInput, MaterialListParams, SetMaterialTargetsInput, UpdateMaterialInput } from "./schema"

const uuid = z.string().uuid()
function assertConfigured() {
  if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).", { code: "CONFIG_ERROR" })
}
function institutePath(instituteId: string) { return `/institutes/${uuid.parse(instituteId)}` }

export async function listMaterials(instituteId: string, params?: MaterialListParams, signal?: AbortSignal) {
  assertConfigured()
  const id = uuid.parse(instituteId)
  const validated = params ? listMaterialsParamsSchema.parse(params) : undefined
  const { data } = await http.get(`${institutePath(id)}/academic-materials`, { params: validated, signal, instituteId: id })
  return materialsListResponseSchema.parse(data)
}
export async function getMaterial(instituteId: string, materialId: string, signal?: AbortSignal) {
  assertConfigured()
  const id = uuid.parse(instituteId)
  const material = uuid.parse(materialId)
  const { data } = await http.get(`${institutePath(id)}/academic-materials/${material}`, { signal, instituteId: id })
  return materialDetailResponseSchema.parse(data).data.material
}
export async function createMaterial(instituteId: string, input: CreateMaterialInput) {
  assertConfigured()
  const id = uuid.parse(instituteId)
  const body = createMaterialPayloadSchema.parse(input)
  const { data } = await http.post(`${institutePath(id)}/academic-materials`, body, { instituteId: id })
  return materialMutationResponseSchema.parse(data).data
}
export async function updateMaterial(instituteId: string, materialId: string, input: UpdateMaterialInput) {
  assertConfigured()
  const id = uuid.parse(instituteId)
  const material = uuid.parse(materialId)
  const body = updateMaterialPayloadSchema.parse(input)
  const { data } = await http.patch(`${institutePath(id)}/academic-materials/${material}`, body, { instituteId: id })
  return materialMutationResponseSchema.parse(data).data
}
export async function setMaterialTargets(instituteId: string, materialId: string, input: SetMaterialTargetsInput) {
  assertConfigured()
  const id = uuid.parse(instituteId)
  const material = uuid.parse(materialId)
  const body = setMaterialTargetsPayloadSchema.parse(input)
  const { data } = await http.put(`${institutePath(id)}/academic-materials/${material}/targets`, body, { instituteId: id })
  return materialMutationResponseSchema.parse(data).data
}
export async function transitionMaterial(instituteId: string, materialId: string, action: "publish" | "unpublish" | "archive") {
  assertConfigured()
  const id = uuid.parse(instituteId)
  const material = uuid.parse(materialId)
  const { data } = await http.post(`${institutePath(id)}/academic-materials/${material}/${action}`, undefined, { instituteId: id })
  return materialMutationResponseSchema.parse(data).data
}
export { academicMaterialSchema }
