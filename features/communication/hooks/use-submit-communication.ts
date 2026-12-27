"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { communicationQueryKeys } from "../keys"
import { submitCommunicationRequest } from "../requests.api"
import type { SubmitCommunicationRequestPayload } from "../requests.types"

/**
 * Submits an individual or bulk communication request.
 *
 * Intentionally disables automatic retries (`retry: false`) so potentially
 * billable or stateful submissions are only retried explicitly using the
 * caller's preserved idempotency key.
 */
export function useSubmitCommunication() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SubmitCommunicationRequestPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return submitCommunicationRequest(instituteId, payload)
    },
    onSuccess: async (_result, variables) => {
      if (!instituteId) return
      const invalidations: Promise<unknown>[] = [
        queryClient.invalidateQueries({
          queryKey: communicationQueryKeys.requests(instituteId),
        }),
        queryClient.invalidateQueries({
          queryKey: communicationQueryKeys.usage(instituteId),
        }),
        queryClient.invalidateQueries({
          queryKey: communicationQueryKeys.credits(instituteId),
        }),
        queryClient.invalidateQueries({
          queryKey: communicationQueryKeys.entitlements(instituteId),
        }),
      ]
      if (variables.channels.includes("in_app")) {
        invalidations.push(
          queryClient.invalidateQueries({
            queryKey: communicationQueryKeys.notifications(instituteId),
          })
        )
      }
      await Promise.all(invalidations)
    },
    retry: false,
  })
}
