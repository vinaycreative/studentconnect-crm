"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"
import { createEnquiry, createFollowup, updateEnquiry, updateFollowup } from "../api"
import { enquiryQueryKeys } from "../keys"
import type { CreateEnquiryInput, CreateFollowupInput, UpdateEnquiryInput, UpdateFollowupInput } from "../types"

function instituteId() { const id = useInstituteStore.getState().activeInstituteId; if (useInstituteStore.getState().isSwitching) throw new HttpError("Institute context is transitioning. Try again.", { code: "INSTITUTE_CONTEXT_TRANSITIONING" }); if (!id) throw new HttpError("An active institute must be selected.", { code: "INSTITUTE_CONTEXT_MISSING" }); return id }
async function refresh(client: ReturnType<typeof useQueryClient>, id: string, enquiryId?: string) { await client.invalidateQueries({ queryKey: enquiryQueryKeys.root(id) }); if (enquiryId) await client.invalidateQueries({ queryKey: enquiryQueryKeys.detail(id, enquiryId) }); }
export function useCreateEnquiry() { const client = useQueryClient(); return useMutation({ mutationFn: (input: CreateEnquiryInput) => createEnquiry(instituteId(), input), onSuccess: (enquiry) => refresh(client, enquiry.institute_id, enquiry.id) }) }
export function useUpdateEnquiry() { const client = useQueryClient(); return useMutation({ mutationFn: ({ enquiryId, input }: { enquiryId: string; input: UpdateEnquiryInput }) => createEnquiryUpdate(instituteId(), enquiryId, input), onSuccess: (enquiry) => refresh(client, enquiry.institute_id, enquiry.id) }) }
async function createEnquiryUpdate(id: string, enquiryId: string, input: UpdateEnquiryInput) { return updateEnquiry(id, enquiryId, input) }
export function useCreateFollowup() { const client = useQueryClient(); return useMutation({ mutationFn: ({ enquiryId, input }: { enquiryId: string; input: CreateFollowupInput }) => createFollowup(instituteId(), enquiryId, input), onSuccess: (followup) => refresh(client, followup.institute_id, followup.enquiry_id) }) }
export function useUpdateFollowup() { const client = useQueryClient(); return useMutation({ mutationFn: ({ enquiryId, followupId, input }: { enquiryId: string; followupId: string; input: UpdateFollowupInput }) => updateFollowup(instituteId(), enquiryId, followupId, input), onSuccess: (followup) => refresh(client, followup.institute_id, followup.enquiry_id) }) }
