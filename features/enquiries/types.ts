import type { z } from "zod"

import type {
  createEnquiryPayloadSchema,
  createFollowupPayloadSchema,
  enquirySchema,
  followupSchema,
  listEnquiriesParamsSchema,
  updateEnquiryPayloadSchema,
  updateFollowupPayloadSchema,
} from "./schema"
import type { EnquiryFormValues } from "./schema"

export type { EnquiryFormValues }

export type Enquiry = z.infer<typeof enquirySchema>
export type EnquiryFollowup = z.infer<typeof followupSchema>
export type EnquiryStatus = Enquiry["status"]
export type EnquirySource = Enquiry["source"]
export type FollowupStatus = EnquiryFollowup["status"]
export type InteractionType = EnquiryFollowup["interaction_type"]
export type ListEnquiriesParams = z.infer<typeof listEnquiriesParamsSchema>
export type CreateEnquiryInput = z.infer<typeof createEnquiryPayloadSchema>
export type UpdateEnquiryInput = z.infer<typeof updateEnquiryPayloadSchema>
export type CreateFollowupInput = z.infer<typeof createFollowupPayloadSchema>
export type UpdateFollowupInput = z.infer<typeof updateFollowupPayloadSchema>

export type EnquiriesListResult = {
  data: { enquiries: Enquiry[] }
  pagination: { total: number; limit: number; offset: number }
}
