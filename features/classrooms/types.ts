export type ClassroomStatus = "active" | "inactive" | "archived"

export type ClassroomStatusFilter = ClassroomStatus | "non_archived" | "all"

export type ClassroomSeatingType =
  | "desks"
  | "chairs"
  | "benches"
  | "lab_stations"
  | "auditorium"
  | "mixed"

export type ClassroomBooleanAmenityKey =
  | "has_projector"
  | "has_smart_board"
  | "has_whiteboard"
  | "has_ac"
  | "has_audio_system"
  | "has_wifi"
  | "has_recording_setup"
  | "is_wheelchair_accessible"

export type ClassroomBooleanTriState = "unset" | "yes" | "no"

export interface ClassroomAmenities {
  has_projector?: boolean
  has_smart_board?: boolean
  has_whiteboard?: boolean
  has_ac?: boolean
  has_audio_system?: boolean
  has_wifi?: boolean
  has_recording_setup?: boolean
  is_wheelchair_accessible?: boolean
  seating_type?: ClassroomSeatingType | null
  equipment?: string[]
  notes?: string | null
}

export interface ClassroomBranchSummary {
  id: string
  code: string
  name: string
  status: "active" | "inactive" | "archived"
}

export interface InstituteClassroom {
  id: string
  institute_id: string
  branch_id: string
  code: string
  name: string
  capacity: number | null
  description: string | null
  amenities: ClassroomAmenities
  status: ClassroomStatus
  created_at: string
  updated_at: string
  branch: ClassroomBranchSummary
}

export interface ClassroomPagination {
  total: number
  limit: number
  offset: number
}

export interface ClassroomsListResult {
  data: {
    classrooms: InstituteClassroom[]
  }
  pagination: ClassroomPagination
}

export interface ListClassroomsParams {
  search?: string
  branch_id?: string
  status?: ClassroomStatus
  include_archived?: boolean
  limit?: number
  offset?: number
}

export interface CreateClassroomInput {
  branch_id: string
  name: string
  capacity?: number | null
  description?: string | null
  amenities?: ClassroomAmenities
}

export interface UpdateClassroomInput {
  name?: string
  capacity?: number | null
  description?: string | null
  amenities?: ClassroomAmenities
}

export type ClassroomLifecycleAction = "deactivate" | "reactivate" | "archive"

export type ClassroomAmenitiesFormValues = {
  has_projector: ClassroomBooleanTriState
  has_smart_board: ClassroomBooleanTriState
  has_whiteboard: ClassroomBooleanTriState
  has_ac: ClassroomBooleanTriState
  has_audio_system: ClassroomBooleanTriState
  has_wifi: ClassroomBooleanTriState
  has_recording_setup: ClassroomBooleanTriState
  is_wheelchair_accessible: ClassroomBooleanTriState
  seating_type: ClassroomSeatingType | ""
  equipment: string[]
  notes: string
}

export type ClassroomFormValues = {
  branch_id: string
  name: string
  capacity: string
  description: string
  amenities: ClassroomAmenitiesFormValues
}
