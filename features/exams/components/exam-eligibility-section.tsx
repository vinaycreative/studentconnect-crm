"use client"

import { useMemo, useState } from "react"
import { CircleAlertIcon, RefreshCwIcon, UsersIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { getExamErrorMessage } from "../errors"
import { useExamEligibility } from "../hooks/use-exam-details"
import type { AcademicExam } from "../types"
import { ExamAttendanceBadge } from "./exam-status-badge"

const PAGE_LIMIT = 20

export function ExamEligibilitySection({ exam }: { exam: AcademicExam }) {
  const [offset, setOffset] = useState(0)

  const eligibilityQuery = useExamEligibility(exam.id, {
    limit: PAGE_LIMIT,
    offset,
  })

  const paperMap = useMemo(
    () => new Map(exam.papers.map((paper) => [paper.id, paper])),
    [exam.papers]
  )
  const batchMap = useMemo(
    () => new Map(exam.batches.map((batch) => [batch.id, batch])),
    [exam.batches]
  )

  const data = eligibilityQuery.data
  const students = data?.students ?? []
  const snapshot = data?.snapshot ?? exam.status !== "draft"
  const total = data?.pagination.total ?? 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant={snapshot ? "secondary" : "outline"}>
              {snapshot ? "Frozen snapshot" : "Live preview"}
            </Badge>
            <span className="text-xs text-muted-foreground tabular-nums">
              {total} roster {total === 1 ? "entry" : "entries"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {snapshot
              ? "Snapshotted at scheduling time. Later batch transfers do not modify this examination roster."
              : "Preview computed from configured batches, timed papers, active/on-hold course enrollments, and effective batch assignments on each paper date."}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={eligibilityQuery.isFetching}
          onClick={() => eligibilityQuery.refetch()}
        >
          <RefreshCwIcon
            className={eligibilityQuery.isFetching ? "animate-spin" : undefined}
          />
          Refresh
        </Button>
      </div>

      {eligibilityQuery.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : eligibilityQuery.isError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{getExamErrorMessage(eligibilityQuery.error)}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => eligibilityQuery.refetch()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : students.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed px-6 py-10 text-center">
          <UsersIcon className="mb-2 size-6 text-muted-foreground" />
          <p className="text-sm font-medium">No eligible roster entries</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {snapshot
              ? "No students were eligible when this examination was scheduled."
              : "Assign participating batches and paper start/end times to preview eligible students."}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Enrollment</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Paper</TableHead>
                  {snapshot ? <TableHead>Attendance</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((row) => {
                  const batch = batchMap.get(row.batch_id)
                  const paper = paperMap.get(row.exam_subject_id)
                  return (
                    <TableRow
                      key={`${row.exam_subject_id}-${row.enrollment_id}`}
                    >
                      <TableCell className="font-medium">
                        {row.first_name} {row.last_name}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {row.enrollment_code}
                      </TableCell>
                      <TableCell className="text-sm">
                        {batch ? `${batch.name} (${batch.code})` : row.batch_id.slice(0, 8)}
                      </TableCell>
                      <TableCell className="text-sm">
                        {paper ? paper.title : row.exam_subject_id.slice(0, 8)}
                      </TableCell>
                      {snapshot ? (
                        <TableCell>
                          {row.attendance_status ? (
                            <ExamAttendanceBadge status={row.attendance_status} />
                          ) : (
                            "—"
                          )}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {total > PAGE_LIMIT ? (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="tabular-nums">
                Showing {offset + 1}–{Math.min(offset + PAGE_LIMIT, total)} of{" "}
                {total}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={offset === 0 || eligibilityQuery.isFetching}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={
                    offset + PAGE_LIMIT >= total || eligibilityQuery.isFetching
                  }
                  onClick={() => setOffset(offset + PAGE_LIMIT)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
