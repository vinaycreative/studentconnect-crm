import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  buildCommunicationQueryParams,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import {
  creditBalanceResponseSchema,
  creditLedgerQuerySchema,
  creditLedgerResponseSchema,
  creditPurchaseQuerySchema,
  creditPurchasesListEnvelopeSchema,
} from "./credits.schema"
import type {
  CreditBalance,
  CreditLedgerResult,
  CreditPurchasesListResult,
  ListCreditLedgerParams,
  ListCreditPurchasesParams,
} from "./credits.types"

export async function getCommunicationCreditBalance(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<CreditBalance> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/credits/balance"
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(creditBalanceResponseSchema, data)
}

export async function getCommunicationCreditLedger(
  instituteId: string,
  params?: ListCreditLedgerParams,
  options?: { signal?: AbortSignal }
): Promise<CreditLedgerResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedParams = creditLedgerQuerySchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/credits/ledger"
    ),
    {
      params: buildCommunicationQueryParams(validatedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(creditLedgerResponseSchema, data)
}

export async function listCommunicationCreditPurchases(
  instituteId: string,
  params?: ListCreditPurchasesParams,
  options?: { signal?: AbortSignal }
): Promise<CreditPurchasesListResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedParams = creditPurchaseQuerySchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/credits/purchases"
    ),
    {
      params: buildCommunicationQueryParams(validatedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return creditPurchasesListEnvelopeSchema.parse(data)
}
