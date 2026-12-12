export type AcademicBatchStatus =
  | "upcoming"
  | "active"
  | "completed"
  | "cancelled"
  | "archived"

export type BatchCreateStatus = "upcoming" | "active"

export type BatchStatusFilter = AcademicBatchStatus | "non_archived" | "all"

export type BatchBranchSummary = {
  id: string
  code: string
  name: string
  status: "active" | "inactive" | "archived"
}

export type BatchCourseSummary = {
  id: string
  code: string
  name: string
  status: "active" | "inactive" | "archived"
}

export type BatchSessionSummary = {
  id: string
  name: string
  start_date: string
  end_date: string
  status: "upcoming" | "active" | "completed" | "archived"
}

export interface AcademicBatch {
  id: string
  institute_id: string
  branch_id: string
  course_id: string
  session_id: string | null
  code: string
  name: string
  description: string | null
  capacity: number | null
  start_date: string | null
  end_date: string | null
  status: AcademicBatchStatus
  created_at: string
  updated_at: string
  branch: BatchBranchSummary
  course: BatchCourseSummary
  session: BatchSessionSummary | null
}

export interface BatchPagination {
  total: number
  limit: number
  offset: number
}

export interface BatchesListResult {
  data: {
    batches: AcademicBatch[]
  }
  pagination: BatchPagination
}

export interface ListBatchesParams {
  search?: string
  branch_id?: string
  course_id?: string
  session_id?: string
  status?: AcademicBatchStatus
  include_archived?: boolean
  limit?: number
  offset?: number
}

export interface CreateBatchInput {
  branch_id: string
  course_id: string
  name: string
  session_id?: string | null
  description?: string | null
  capacity?: number | null
  start_date?: string | null
  end_date?: string | null
  status?: BatchCreateStatus
}

export interface UpdateBatchInput {
  name?: string
  session_id?: string | null
  description?: string | null
  capacity?: number | null
  start_date?: string | null
  end_date?: string | null
}

export type BatchLifecycleAction = "activate" | "complete" | "cancel" | "archive"

export type BatchFormValues = {
  branch_id: string
  course_id: string
  session_id: string
  name: string
  description: string
  capacity: string
  start_date: string
  end_date: string
  status: BatchCreateStatus
}

export type BatchParticipant = {
  assignment: {
    id: string
    enrollment_id: string
    batch_id: string
    roll_number: string | null
    start_date: string
    end_date: string | null
    change_reason: string | null
    assigned_by: string | null
    created_at: string
  }
  enrollment?: { id: string; student_id: string; course_id: string; branch_id: string; session_id: string | null; enrollment_code: string; status: "active" | "on_hold" | "completed" | "cancelled" }
  student?: { id: string; student_code: string; first_name: string; last_name: string | null; email: string | null; phone: string | null; status: "active" | "inactive" | "archived" }
}

export type BatchParticipantsResult = { data: { students: BatchParticipant[] }; pagination: { total: number; limit: number; offset: number } }
export type ListBatchParticipantsParams = { as_of?: string; limit?: number; offset?: number }
