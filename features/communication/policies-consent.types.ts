import type { z } from "zod"

import type {
  consentActionSchema,
  consentStateSchema,
  recordStudentConsentPayloadSchema,
  studentConsentContactSchema,
  studentConsentQuerySchema,
  studentConsentResponseSchema,
  updateInstitutePoliciesPayloadSchema,
} from "./policies-consent.schema"

export type ConsentAction = z.output<typeof consentActionSchema>
export type ConsentState = z.output<typeof consentStateSchema>
export type StudentConsentContact = z.output<typeof studentConsentContactSchema>
export type StudentConsentQuery = z.output<typeof studentConsentQuerySchema>
export type StudentConsentResponse = z.output<typeof studentConsentResponseSchema>
export type RecordStudentConsentPayload = z.input<
  typeof recordStudentConsentPayloadSchema
>
export type UpdateInstitutePoliciesPayload = z.input<
  typeof updateInstitutePoliciesPayloadSchema
>
