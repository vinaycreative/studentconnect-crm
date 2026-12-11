"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"
import { cancelProfessorAssignment, completeProfessorAssignment, createProfessorAssignment, deactivateProfessorAssignment, reactivateProfessorAssignment, updateProfessorAssignment } from "../api"
import { professorAssignmentQueryKeys } from "../keys"
import type { CreateProfessorAssignmentInput, UpdateProfessorAssignmentInput } from "../types"
function instituteId() { const id = useInstituteStore.getState().activeInstituteId; if (!id) throw new HttpError("An active institute must be selected.", { code: "INSTITUTE_CONTEXT_MISSING" }); return id }
function refresh(client: ReturnType<typeof useQueryClient>, id: string) { return client.invalidateQueries({ queryKey: professorAssignmentQueryKeys.root(id) }) }
export function getProfessorAssignmentInstituteId(assignment: { institute_id: string }) { return assignment.institute_id }
export function useCreateProfessorAssignment() { const client = useQueryClient(); return useMutation({ mutationFn: (input: CreateProfessorAssignmentInput) => { const id = instituteId(); return createProfessorAssignment(id, input) }, onSuccess: (a) => refresh(client, a.institute_id) }) }
export function useUpdateProfessorAssignment() { const client = useQueryClient(); return useMutation({ mutationFn: ({ assignmentId, input }: { assignmentId: string; input: UpdateProfessorAssignmentInput }) => updateProfessorAssignment(instituteId(), assignmentId, input), onSuccess: (a) => refresh(client, a.institute_id) }) }
function useLifecycleMutation(fn: (i: string, a: string) => Promise<{ institute_id: string }>) { const client = useQueryClient(); return useMutation({ mutationFn: (assignmentId: string) => fn(instituteId(), assignmentId), onSuccess: (assignment) => refresh(client, getProfessorAssignmentInstituteId(assignment)) }) }
export const useDeactivateProfessorAssignment = () => useLifecycleMutation(deactivateProfessorAssignment)
export const useReactivateProfessorAssignment = () => useLifecycleMutation(reactivateProfessorAssignment)
export const useCompleteProfessorAssignment = () => useLifecycleMutation(completeProfessorAssignment)
export const useCancelProfessorAssignment = () => useLifecycleMutation(cancelProfessorAssignment)
