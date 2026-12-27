"use client"

import { useCallback, useRef, useState } from "react"

import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { previewAudience } from "../audience.api"
import type {
  AudiencePreviewPayload,
  AudiencePreviewResult,
} from "../audience.types"

export type AudiencePreviewState = {
  instituteId: string | null
  signature: string | null
  data: AudiencePreviewResult | null
  isPending: boolean
  error: unknown
}

const INITIAL_STATE: AudiencePreviewState = {
  instituteId: null,
  signature: null,
  data: null,
  isPending: false,
  error: null,
}

/**
 * Runs abortable, race-safe stateless audience previews via
 * `POST /v1/institutes/:instituteId/communication/audience-preview`.
 *
 * Outdated requests are aborted and ignored so stale responses can never
 * overwrite a newer audience selection or another institute's context.
 */
export function useAudiencePreview() {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const [state, setState] = useState<AudiencePreviewState>(INITIAL_STATE)
  const requestIdRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)

  const reset = useCallback(() => {
    requestIdRef.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    setState(INITIAL_STATE)
  }, [])

  const resolve = useCallback(
    async (
      payload: AudiencePreviewPayload,
      signature: string
    ): Promise<AudiencePreviewResult | null> => {
      if (!instituteId || !isReady || isSwitching) {
        const error = new HttpError(
          "Active institute context is not ready yet.",
          { code: "INSTITUTE_CONTEXT_MISSING" }
        )
        setState({
          instituteId,
          signature,
          data: null,
          isPending: false,
          error,
        })
        return null
      }

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      const requestId = requestIdRef.current + 1
      requestIdRef.current = requestId
      const targetInstituteId = instituteId

      setState({
        instituteId: targetInstituteId,
        signature,
        data: null,
        isPending: true,
        error: null,
      })

      try {
        const result = await previewAudience(targetInstituteId, payload, {
          signal: controller.signal,
        })
        if (
          requestIdRef.current !== requestId ||
          controller.signal.aborted
        ) {
          return null
        }
        setState({
          instituteId: targetInstituteId,
          signature,
          data: result,
          isPending: false,
          error: null,
        })
        return result
      } catch (error) {
        if (
          requestIdRef.current !== requestId ||
          controller.signal.aborted ||
          isRequestCanceledError(error)
        ) {
          return null
        }
        setState({
          instituteId: targetInstituteId,
          signature,
          data: null,
          isPending: false,
          error,
        })
        return null
      }
    },
    [instituteId, isReady, isSwitching]
  )

  const isSameInstitute = Boolean(instituteId) && state.instituteId === instituteId

  return {
    data: isSameInstitute ? state.data : null,
    resolvedSignature: isSameInstitute ? state.signature : null,
    isPending: isSameInstitute && state.isPending,
    error: isSameInstitute ? state.error : null,
    resolve,
    reset,
  }
}
