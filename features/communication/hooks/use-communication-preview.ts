"use client"

import { useCallback, useRef, useState } from "react"

import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { previewCommunication } from "../requests.api"
import type {
  CommunicationPreviewPayload,
  CommunicationPreviewResult,
} from "../requests.types"

export type CommunicationPreviewState = {
  instituteId: string | null
  signature: string | null
  data: CommunicationPreviewResult | null
  isPending: boolean
  error: unknown
}

const INITIAL_STATE: CommunicationPreviewState = {
  instituteId: null,
  signature: null,
  data: null,
  isPending: false,
  error: null,
}

/**
 * Runs abortable, race-safe side-effect-free message previews via
 * `POST /v1/institutes/:instituteId/communication/preview`.
 */
export function useCommunicationPreview() {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const [state, setState] = useState<CommunicationPreviewState>(INITIAL_STATE)
  const requestIdRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)

  const reset = useCallback(() => {
    requestIdRef.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    setState(INITIAL_STATE)
  }, [])

  const runPreview = useCallback(
    async (
      payload: CommunicationPreviewPayload,
      signature: string
    ): Promise<CommunicationPreviewResult | null> => {
      if (!instituteId || !isReady || isSwitching) {
        setState({
          instituteId,
          signature,
          data: null,
          isPending: false,
          error: new HttpError("Active institute context is not ready yet.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          }),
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
        const result = await previewCommunication(targetInstituteId, payload, {
          signal: controller.signal,
        })
        if (requestIdRef.current !== requestId || controller.signal.aborted) {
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

  const isSameInstitute =
    Boolean(instituteId) && state.instituteId === instituteId

  return {
    data: isSameInstitute ? state.data : null,
    resolvedSignature: isSameInstitute ? state.signature : null,
    isPending: isSameInstitute && state.isPending,
    error: isSameInstitute ? state.error : null,
    runPreview,
    reset,
  }
}
