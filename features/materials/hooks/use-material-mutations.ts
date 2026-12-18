"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"
import { createMaterial, setMaterialTargets, transitionMaterial, updateMaterial } from "../api"
import { materialQueryKeys } from "../keys"
import type { CreateMaterialInput, SetMaterialTargetsInput, UpdateMaterialInput } from "../schema"

export function useMaterialMutations() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  const requireInstitute = () => {
    if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
    return instituteId
  }
  const invalidate = () => client.invalidateQueries({ queryKey: materialQueryKeys.root(instituteId) })
  const create = useMutation({ mutationFn: (input: CreateMaterialInput) => createMaterial(requireInstitute(), input), onSuccess: invalidate })
  const update = useMutation({ mutationFn: ({ id, input }: { id: string; input: UpdateMaterialInput }) => updateMaterial(requireInstitute(), id, input), onSuccess: invalidate })
  const targets = useMutation({ mutationFn: ({ id, input }: { id: string; input: SetMaterialTargetsInput }) => setMaterialTargets(requireInstitute(), id, input), onSuccess: invalidate })
  const lifecycle = useMutation({ mutationFn: ({ id, action }: { id: string; action: "publish" | "unpublish" | "archive" }) => transitionMaterial(requireInstitute(), id, action), onSuccess: invalidate })
  return { create, update, targets, lifecycle }
}
