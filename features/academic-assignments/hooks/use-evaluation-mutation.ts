"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"
import { evaluateSubmission } from "../api"
import { academicAssignmentKeys } from "../keys"
import type { EvaluationPayload } from "../schema"

export function useEvaluateSubmission() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ assignmentId, submissionId, input }: { assignmentId: string; submissionId: string; input: EvaluationPayload }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return evaluateSubmission(instituteId, assignmentId, submissionId, input)
    },
    onSuccess: async (_result, variables) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: academicAssignmentKeys.root(instituteId) }),
        client.invalidateQueries({ queryKey: academicAssignmentKeys.detail(instituteId, variables.assignmentId) }),
        client.invalidateQueries({ queryKey: academicAssignmentKeys.submission(instituteId, variables.assignmentId, variables.submissionId) }),
        client.invalidateQueries({ queryKey: academicAssignmentKeys.submissions(instituteId, variables.assignmentId, 100, 0) }),
        client.invalidateQueries({ queryKey: academicAssignmentKeys.summary(instituteId, variables.assignmentId) }),
      ])
    },
  })
}
