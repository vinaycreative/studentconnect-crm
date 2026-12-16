"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { allocatePayment, confirmPayment, recordPayment } from "../collections-api"
import { collectionQueryKeys } from "../collections-keys"
import { feeQueryKeys } from "../keys"
import { studentQueryKeys } from "@/features/students/keys"
import type { CreatePaymentInput, ManualAllocationInput } from "../collections-types"
function refreshStudentFinancialViews(client: ReturnType<typeof useQueryClient>, instituteId: string | null) { void client.invalidateQueries({ queryKey: studentQueryKeys.root(instituteId) }) }
export function useRecordPayment() { const client = useQueryClient(); const { instituteId } = useInstitute(); return useMutation({ mutationFn: ({ agreementId, input }: { agreementId: string; input: CreatePaymentInput }) => instituteId ? recordPayment(instituteId, agreementId, input) : Promise.reject(new Error("Active institute UUID is required.")), onSuccess: () => { void client.invalidateQueries({ queryKey: collectionQueryKeys.root(instituteId) }); void client.invalidateQueries({ queryKey: feeQueryKeys.root(instituteId) }); refreshStudentFinancialViews(client, instituteId) } }) }
export function useConfirmPayment() { const client = useQueryClient(); const { instituteId } = useInstitute(); return useMutation({ mutationFn: (paymentId: string) => instituteId ? confirmPayment(instituteId, paymentId) : Promise.reject(new Error("Active institute UUID is required.")), onSuccess: () => { void client.invalidateQueries({ queryKey: collectionQueryKeys.root(instituteId) }); void client.invalidateQueries({ queryKey: feeQueryKeys.root(instituteId) }); refreshStudentFinancialViews(client, instituteId) } }) }
export function useAllocatePayment() { const client = useQueryClient(); const { instituteId } = useInstitute(); return useMutation({ mutationFn: ({ paymentId, input }: { paymentId: string; input: ManualAllocationInput }) => instituteId ? allocatePayment(instituteId, paymentId, input) : Promise.reject(new Error("Active institute UUID is required.")), onSuccess: () => { void client.invalidateQueries({ queryKey: collectionQueryKeys.root(instituteId) }); void client.invalidateQueries({ queryKey: feeQueryKeys.root(instituteId) }); refreshStudentFinancialViews(client, instituteId) } }) }
