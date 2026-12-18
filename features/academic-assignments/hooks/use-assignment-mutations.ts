"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"
import { createAssignment, setAssignmentTargets, transitionAssignment, updateAssignment } from "../api"
import { academicAssignmentKeys } from "../keys"
import type { AssignmentPayload, AssignmentTargetInput } from "../schema"

export function useAssignmentMutations() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  const requireInstitute = () => { if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" }); return instituteId }
  const invalidate = () => client.invalidateQueries({ queryKey: academicAssignmentKeys.root(instituteId) })
  const create = useMutation({ mutationFn: (input: AssignmentPayload) => createAssignment(requireInstitute(), input), onSuccess: invalidate })
  const update = useMutation({ mutationFn: ({ id, input }: { id: string; input: Partial<AssignmentPayload> }) => updateAssignment(requireInstitute(), id, input), onSuccess: invalidate })
  const targets = useMutation({ mutationFn: ({ id, targets }: { id: string; targets: AssignmentTargetInput[] }) => setAssignmentTargets(requireInstitute(), id, targets), onSuccess: invalidate })
  const lifecycle = useMutation({ mutationFn: ({ id, action }: { id: string; action: "publish" | "close" | "cancel" | "archive" }) => transitionAssignment(requireInstitute(), id, action), onSuccess: invalidate })
  return { create, update, targets, lifecycle }
}
