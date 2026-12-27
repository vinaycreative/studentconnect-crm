import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  buildCommunicationQueryParams,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import { communicationUuidSchema } from "./communication.schema"
import {
  cancelDeliveryPayloadSchema,
  deliveryRecordSchema,
  listDeliveriesQuerySchema,
  listDeliveriesResponseSchema,
  listDeliveryAttemptsResponseSchema,
  listDeliveryEventsResponseSchema,
  reconcileDeliveryPayloadSchema,
  reconcileDeliveryResponseSchema,
} from "./deliveries.schema"
import type {
  CancelDeliveryPayload,
  DeliveryRecord,
  ListDeliveriesParams,
  ListDeliveriesResult,
  ListDeliveryAttemptsResult,
  ListDeliveryEventsResult,
  ReconcileDeliveryPayload,
  ReconcileDeliveryResult,
} from "./deliveries.types"

function validateDeliveryId(id: string): string {
  return communicationUuidSchema.parse(id)
}

export async function listDeliveries(
  instituteId: string,
  params?: ListDeliveriesParams,
  options?: { signal?: AbortSignal }
): Promise<ListDeliveriesResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedParams = listDeliveriesQuerySchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(validInstituteId, "/communication/deliveries"),
    {
      params: buildCommunicationQueryParams(validatedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(listDeliveriesResponseSchema, data)
}

export async function getDeliveryDetail(
  instituteId: string,
  deliveryId: string,
  options?: { signal?: AbortSignal }
): Promise<DeliveryRecord> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateDeliveryId(deliveryId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      `/communication/deliveries/${validId}`
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(deliveryRecordSchema, data)
}

export async function listDeliveryAttempts(
  instituteId: string,
  deliveryId: string,
  options?: { signal?: AbortSignal }
): Promise<ListDeliveryAttemptsResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateDeliveryId(deliveryId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      `/communication/deliveries/${validId}/attempts`
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    listDeliveryAttemptsResponseSchema,
    data
  )
}

export async function listDeliveryEvents(
  instituteId: string,
  deliveryId: string,
  options?: { signal?: AbortSignal }
): Promise<ListDeliveryEventsResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateDeliveryId(deliveryId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      `/communication/deliveries/${validId}/events`
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(listDeliveryEventsResponseSchema, data)
}

export async function retryDelivery(
  instituteId: string,
  deliveryId: string
): Promise<unknown> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateDeliveryId(deliveryId)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/deliveries/${validId}/retry`
    ),
    {},
    { instituteId: validInstituteId }
  )

  return data
}

export async function reconcileDelivery(
  instituteId: string,
  deliveryId: string,
  payload: ReconcileDeliveryPayload
): Promise<ReconcileDeliveryResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateDeliveryId(deliveryId)
  const validatedPayload = reconcileDeliveryPayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/deliveries/${validId}/reconcile`
    ),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return parseCommunicationDataEnvelope(reconcileDeliveryResponseSchema, data)
}

export async function cancelDelivery(
  instituteId: string,
  deliveryId: string,
  payload?: CancelDeliveryPayload
): Promise<unknown> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validId = validateDeliveryId(deliveryId)
  const validatedPayload = cancelDeliveryPayloadSchema.parse(payload ?? {})

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/deliveries/${validId}/cancel`
    ),
    validatedPayload,
    { instituteId: validInstituteId }
  )

  return data
}
