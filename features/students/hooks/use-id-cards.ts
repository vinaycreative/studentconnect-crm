"use client"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"
import { issueStudentIdCards, listStudentIdCards, replaceStudentIdCard, revokeStudentIdCard } from "../id-cards"
import { studentQueryKeys } from "../keys"
function currentInstitute() { const state = useInstituteStore.getState(); if (!state.activeInstituteId || state.isSwitching) throw new HttpError("Select an active institute.", { code: "INSTITUTE_CONTEXT_MISSING" }); return state.activeInstituteId }
export function useStudentIdCards(studentId: string) { const { instituteId, isReady, isSwitching } = useInstitute(); return useQuery({ queryKey: studentQueryKeys.cards(instituteId, studentId), queryFn: ({ signal }) => listStudentIdCards(instituteId!, studentId, signal), enabled: Boolean(instituteId && studentId && isReady && !isSwitching), retry: false }) }
export function useIssueStudentIdCards() { const client = useQueryClient(); return useMutation({ mutationFn: (studentIds: string[]) => issueStudentIdCards(currentInstitute(), studentIds), onSuccess: () => { void client.invalidateQueries({ queryKey: studentQueryKeys.root(currentInstitute()) }) } }) }
export function useReplaceStudentIdCard(studentId: string) { const client = useQueryClient(); return useMutation({ mutationFn: (cardId: string) => replaceStudentIdCard(currentInstitute(), cardId), onSuccess: () => { void client.invalidateQueries({ queryKey: studentQueryKeys.cards(currentInstitute(), studentId) }); void client.invalidateQueries({ queryKey: studentQueryKeys.root(currentInstitute()) }) } }) }
export function useRevokeStudentIdCard(studentId: string) { const client = useQueryClient(); return useMutation({ mutationFn: ({ cardId, reason }: { cardId: string; reason: string }) => revokeStudentIdCard(currentInstitute(), cardId, reason), onSuccess: () => { void client.invalidateQueries({ queryKey: studentQueryKeys.cards(currentInstitute(), studentId) }); void client.invalidateQueries({ queryKey: studentQueryKeys.root(currentInstitute()) }) } }) }
