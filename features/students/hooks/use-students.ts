"use client"
import { useQuery } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"
import { getStudent, listStudentDocuments, listStudents } from "../api"
import { studentQueryKeys } from "../keys"
import type { ListStudentsParams } from "../types"
const retry = (count: number, error: unknown) => isRequestCanceledError(error) ? false : error instanceof HttpError && [400, 401, 403, 404].includes(error.status ?? 0) ? false : count < 1
export function useStudentsList(query?: ListStudentsParams, options?: { enabled?: boolean }) { const { instituteId, isReady, isSwitching } = useInstitute(); return useQuery({ queryKey: studentQueryKeys.list(instituteId, query), queryFn: async ({ signal }) => { if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" }); return listStudents(instituteId, query, { signal }) }, enabled: Boolean(instituteId) && isReady && !isSwitching && (options?.enabled ?? true), retry }) }
export function useStudentDetails(studentId: string | null, enabled = true) { const { instituteId, isReady, isSwitching } = useInstitute(); return useQuery({ queryKey: studentQueryKeys.detail(instituteId, studentId), queryFn: ({ signal }) => instituteId && studentId ? getStudent(instituteId, studentId, { signal }) : Promise.reject(new HttpError("Student UUID is required.", { code: "VALIDATION_ERROR" })), enabled: Boolean(instituteId && studentId) && isReady && !isSwitching && enabled, retry }) }
export function useStudentDocuments(studentId: string | null, enabled = true) { const { instituteId, isReady, isSwitching } = useInstitute(); return useQuery({ queryKey: studentQueryKeys.documents(instituteId, studentId), queryFn: ({ signal }) => instituteId && studentId ? listStudentDocuments(instituteId, studentId, { signal }) : Promise.reject(new HttpError("Student UUID is required.", { code: "VALIDATION_ERROR" })), enabled: Boolean(instituteId && studentId) && isReady && !isSwitching && enabled, retry }) }
