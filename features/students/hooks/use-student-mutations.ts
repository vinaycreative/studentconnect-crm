"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"
import { createStudent, exportStudents, importStudents, registerStudentDocument, updateStudent, verifyStudentDocument } from "../api"
import { studentQueryKeys } from "../keys"
import type { ListStudentsParams, StudentInput, StudentUpdateInput } from "../types"
function instituteId() { const state = useInstituteStore.getState(); if (state.isSwitching) throw new HttpError("Institute context is transitioning. Try again.", { code: "INSTITUTE_CONTEXT_TRANSITIONING" }); if (!state.activeInstituteId) throw new HttpError("An active institute must be selected.", { code: "INSTITUTE_CONTEXT_MISSING" }); return state.activeInstituteId }
function refresh(client: ReturnType<typeof useQueryClient>, id: string, studentId?: string) { void client.invalidateQueries({ queryKey: studentQueryKeys.root(id) }); if (studentId) void client.invalidateQueries({ queryKey: studentQueryKeys.detail(id, studentId) }); }
export function useCreateStudent() { const client = useQueryClient(); return useMutation({ mutationFn: (input: StudentInput) => createStudent(instituteId(), input), onSuccess: (student) => refresh(client, student.institute_id, student.id) }) }
export function useUpdateStudent() { const client = useQueryClient(); return useMutation({ mutationFn: ({ studentId, input }: { studentId: string; input: StudentUpdateInput }) => updateStudent(instituteId(), studentId, input), onSuccess: (student) => refresh(client, student.institute_id, student.id) }) }
export function useImportStudents() { const client = useQueryClient(); return useMutation({ mutationFn: (rows: StudentInput[]) => importStudents(instituteId(), rows), onSuccess: () => refresh(client, instituteId()), onError: () => { const id = useInstituteStore.getState().activeInstituteId; if (id) refresh(client, id) } }) }
export function useExportStudents() { return useMutation({ mutationFn: (query?: Omit<ListStudentsParams, "limit" | "offset">) => exportStudents(instituteId(), query) }) }
export function useRegisterStudentDocument() { const client = useQueryClient(); return useMutation({ mutationFn: ({ studentId, input }: { studentId: string; input: unknown }) => registerStudentDocument(instituteId(), studentId, input), onSuccess: (document) => { void client.invalidateQueries({ queryKey: studentQueryKeys.documents(document.institute_id, document.student_id) }) } }) }
export function useVerifyStudentDocument() { const client = useQueryClient(); return useMutation({ mutationFn: ({ studentId, documentId, status }: { studentId: string; documentId: string; status: "verified" | "rejected" }) => verifyStudentDocument(instituteId(), studentId, documentId, status), onSuccess: (document) => { void client.invalidateQueries({ queryKey: studentQueryKeys.documents(document.institute_id, document.student_id) }) } }) }
