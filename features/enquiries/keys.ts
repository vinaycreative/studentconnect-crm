import { instituteQueryKeys } from "@/features/institutes/keys"
import type { ListEnquiriesParams } from "./types"

export const enquiryQueryKeys = {
  root: (instituteId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "enquiries"),
  list: (instituteId: string | null | undefined, params?: ListEnquiriesParams) => instituteQueryKeys.scoped(instituteId, "enquiries", "list", {
    search: params?.search ?? null, status: params?.status ?? null, branch_id: params?.branch_id ?? null,
    assigned_member_id: params?.assigned_member_id ?? null, source: params?.source ?? null,
    limit: params?.limit ?? 20, offset: params?.offset ?? 0,
  }),
  detail: (instituteId: string | null | undefined, enquiryId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "enquiries", "detail", enquiryId ?? null),
  followups: (instituteId: string | null | undefined, enquiryId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "enquiries", "followups", enquiryId ?? null),
} as const
