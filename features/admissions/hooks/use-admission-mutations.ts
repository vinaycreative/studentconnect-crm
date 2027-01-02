"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useInstituteStore } from "@/features/institutes/store"
import { useInvalidateInstituteUsage } from "@/features/subscriptions"
import { HttpError } from "@/lib/http"
import { assignEnrollmentToBatch, createAdmission, transferEnrollmentToBatch, updateEnrollmentStatus } from "../api"
import { admissionQueryKeys } from "../keys"
import type { BatchAssignmentInput, CreateAdmissionInput, EnrollmentStatusInput } from "../types"
function instituteId() { const state = useInstituteStore.getState(); if (state.isSwitching) throw new HttpError("Institute context is transitioning. Try again.", { code: "INSTITUTE_CONTEXT_TRANSITIONING" }); if (!state.activeInstituteId) throw new HttpError("An active institute must be selected.", { code: "INSTITUTE_CONTEXT_MISSING" }); return state.activeInstituteId }
export function useCreateAdmission() { const client = useQueryClient(); const invalidateUsage = useInvalidateInstituteUsage(); return useMutation({ mutationFn: (input: CreateAdmissionInput) => createAdmission(instituteId(), input), onSuccess: async () => { const id = instituteId(); void client.invalidateQueries({ queryKey: admissionQueryKeys.root(id) }); void client.invalidateQueries({ queryKey: ["institute", id, "enquiries"] }); void client.invalidateQueries({ queryKey: ["institute", id, "students"] }); void client.invalidateQueries({ queryKey: ["institute", id, "batches"] }); void client.invalidateQueries({ queryKey: ["institute", id, "fee-agreements"] }); void client.invalidateQueries({ queryKey: ["institute", id, "fee-collections"] }); await invalidateUsage(id) } }) }

function refreshEnrollment(client: ReturnType<typeof useQueryClient>, id: string) {
  void client.invalidateQueries({ queryKey: admissionQueryKeys.root(id) })
  void client.invalidateQueries({ queryKey: ["institute", id, "batches"] })
  void client.invalidateQueries({ queryKey: ["institute", id, "students"] })
}

export function useAssignEnrollmentToBatch() { const client = useQueryClient(); return useMutation({ mutationFn: ({ enrollmentId, input }: { enrollmentId: string; input: BatchAssignmentInput }) => { const id = instituteId(); return assignEnrollmentToBatch(id, enrollmentId, input) }, onSuccess: () => refreshEnrollment(client, instituteId()) }) }
export function useTransferEnrollmentToBatch() { const client = useQueryClient(); return useMutation({ mutationFn: ({ enrollmentId, input }: { enrollmentId: string; input: BatchAssignmentInput }) => { const id = instituteId(); return transferEnrollmentToBatch(id, enrollmentId, input) }, onSuccess: () => refreshEnrollment(client, instituteId()) }) }
export function useUpdateEnrollmentStatus() { const client = useQueryClient(); return useMutation({ mutationFn: ({ enrollmentId, input }: { enrollmentId: string; input: EnrollmentStatusInput }) => { const id = instituteId(); return updateEnrollmentStatus(id, enrollmentId, input) }, onSuccess: () => refreshEnrollment(client, instituteId()) }) }
