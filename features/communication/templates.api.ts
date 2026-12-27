import { HttpError, http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  buildCommunicationQueryParams,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import { communicationUuidSchema } from "./communication.schema"
import {
  activateTemplatePayloadSchema,
  createTemplateApprovalPayloadSchema,
  createTemplateVersionPayloadSchema,
  customizeTemplatePayloadSchema,
  listTemplateApprovalsResponseSchema,
  listTemplateVariablesResponseSchema,
  listTemplatesQuerySchema,
  listTemplatesResponseSchema,
  previewTemplatePayloadSchema,
  previewTemplateResponseSchema,
  restoreDefaultTemplatePayloadSchema,
  restoreDefaultTemplateResponseSchema,
  safeTemplateSchema,
  simulateTemplateApprovalPayloadSchema,
  templateApprovalSchema,
  updateDraftTemplatePayloadSchema,
} from "./templates.schema"
import type {
  CreateTemplateApprovalPayload,
  CreateTemplateVersionPayload,
  CustomizeTemplatePayload,
  ListTemplatesParams,
  ListTemplatesResult,
  PreviewTemplatePayload,
  PreviewTemplateResult,
  RestoreDefaultTemplatePayload,
  RestoreDefaultTemplateResult,
  SafeTemplate,
  SimulateTemplateApprovalPayload,
  TemplateApproval,
  TemplateVariableSpec,
  UpdateDraftTemplatePayload,
} from "./templates.types"

function validateId(id: string, label: string): string {
  try {
    return communicationUuidSchema.parse(id)
  } catch {
    throw new HttpError(`${label} must be a valid UUID.`, {
      code: "VALIDATION_ERROR",
    })
  }
}

export async function listTemplateVariables(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<TemplateVariableSpec[]> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/templates/variables"
    ),
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(
    listTemplateVariablesResponseSchema,
    data
  ).variables
}

export async function listTemplates(
  instituteId: string,
  params?: ListTemplatesParams,
  options?: { signal?: AbortSignal }
): Promise<ListTemplatesResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const parsedParams = listTemplatesQuerySchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/communication/templates"),
    {
      params: buildCommunicationQueryParams(parsedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(listTemplatesResponseSchema, data)
}

export async function getTemplateDetail(
  instituteId: string,
  templateId: string,
  options?: { signal?: AbortSignal }
): Promise<SafeTemplate> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validTemplateId = validateId(templateId, "Template ID")

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      `/communication/templates/${validTemplateId}`
    ),
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(safeTemplateSchema, data)
}

export async function customizeTemplate(
  instituteId: string,
  payload: CustomizeTemplatePayload,
  options?: { signal?: AbortSignal }
): Promise<SafeTemplate> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = customizeTemplatePayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      "/communication/templates/customize"
    ),
    validatedPayload,
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(safeTemplateSchema, data)
}

export async function updateDraftTemplate(
  instituteId: string,
  templateId: string,
  payload: UpdateDraftTemplatePayload,
  options?: { signal?: AbortSignal }
): Promise<SafeTemplate> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validTemplateId = validateId(templateId, "Template ID")
  const validatedPayload = updateDraftTemplatePayloadSchema.parse(payload)

  const { data } = await http.patch(
    communicationInstitutePath(
      validInstituteId,
      `/communication/templates/${validTemplateId}`
    ),
    validatedPayload,
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(safeTemplateSchema, data)
}

export async function createTemplateVersion(
  instituteId: string,
  templateId: string,
  payload: CreateTemplateVersionPayload,
  options?: { signal?: AbortSignal }
): Promise<SafeTemplate> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validTemplateId = validateId(templateId, "Template ID")
  const validatedPayload = createTemplateVersionPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/templates/${validTemplateId}/versions`
    ),
    validatedPayload,
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(safeTemplateSchema, data)
}

export async function previewTemplate(
  instituteId: string,
  templateId: string,
  payload?: PreviewTemplatePayload,
  options?: { signal?: AbortSignal }
): Promise<PreviewTemplateResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validTemplateId = validateId(templateId, "Template ID")
  const validatedPayload = previewTemplatePayloadSchema.parse(payload ?? {})

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/templates/${validTemplateId}/preview`
    ),
    validatedPayload,
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(previewTemplateResponseSchema, data)
}

export async function activateTemplate(
  instituteId: string,
  templateId: string,
  expectedRevision: number,
  options?: { signal?: AbortSignal }
): Promise<SafeTemplate> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validTemplateId = validateId(templateId, "Template ID")
  const payload = activateTemplatePayloadSchema.parse({
    expected_revision: expectedRevision,
  })

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/templates/${validTemplateId}/activate`
    ),
    payload,
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(safeTemplateSchema, data)
}

export async function archiveTemplate(
  instituteId: string,
  templateId: string,
  options?: { signal?: AbortSignal }
): Promise<SafeTemplate> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validTemplateId = validateId(templateId, "Template ID")

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/templates/${validTemplateId}/archive`
    ),
    {},
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(safeTemplateSchema, data)
}

export async function restoreDefaultTemplate(
  instituteId: string,
  payload: RestoreDefaultTemplatePayload,
  options?: { signal?: AbortSignal }
): Promise<RestoreDefaultTemplateResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = restoreDefaultTemplatePayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      "/communication/templates/restore-default"
    ),
    validatedPayload,
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(
    restoreDefaultTemplateResponseSchema,
    data
  )
}

export async function listTemplateApprovals(
  instituteId: string,
  templateId?: string,
  options?: { signal?: AbortSignal }
): Promise<TemplateApproval[]> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validTemplateId = templateId
    ? validateId(templateId, "Template ID")
    : undefined

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/templates/approvals"
    ),
    {
      params: validTemplateId ? { template_id: validTemplateId } : undefined,
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    listTemplateApprovalsResponseSchema,
    data
  ).approvals
}

export async function createTemplateApproval(
  instituteId: string,
  payload: CreateTemplateApprovalPayload,
  options?: { signal?: AbortSignal }
): Promise<TemplateApproval> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = createTemplateApprovalPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      "/communication/templates/approvals"
    ),
    validatedPayload,
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(templateApprovalSchema, data)
}

export async function simulateTemplateApprovalOutcome(
  instituteId: string,
  approvalId: string,
  payload: SimulateTemplateApprovalPayload,
  options?: { signal?: AbortSignal }
): Promise<TemplateApproval> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validApprovalId = validateId(approvalId, "Approval ID")
  const validatedPayload = simulateTemplateApprovalPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/templates/approvals/${validApprovalId}/simulate-outcome`
    ),
    validatedPayload,
    { signal: options?.signal, instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(templateApprovalSchema, data)
}
