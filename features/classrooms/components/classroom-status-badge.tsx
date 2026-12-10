import {
  AccessibilityIcon,
  AirVentIcon,
  MonitorPlayIcon,
  PresentationIcon,
  ProjectorIcon,
  VideoIcon,
  Volume2Icon,
  WifiIcon,
  type LucideIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/shared/status-badge"
import { cn } from "@/lib/utils"

import { CLASSROOM_BOOLEAN_AMENITY_KEYS } from "../schema"
import type {
  ClassroomAmenities,
  ClassroomBooleanAmenityKey,
  ClassroomSeatingType,
  ClassroomStatus,
} from "../types"

const CLASSROOM_STATUS_LABELS: Record<ClassroomStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  archived: "Archived",
}

export const CLASSROOM_SEATING_TYPE_LABELS: Record<
  ClassroomSeatingType,
  string
> = {
  desks: "Desks",
  chairs: "Chairs",
  benches: "Benches",
  lab_stations: "Lab stations",
  auditorium: "Auditorium",
  mixed: "Mixed",
}

export const CLASSROOM_BOOLEAN_AMENITY_META: Record<
  ClassroomBooleanAmenityKey,
  { label: string; shortLabel: string; icon: LucideIcon }
> = {
  has_projector: {
    label: "Projector",
    shortLabel: "Projector",
    icon: ProjectorIcon,
  },
  has_smart_board: {
    label: "Smart board",
    shortLabel: "Smart board",
    icon: MonitorPlayIcon,
  },
  has_whiteboard: {
    label: "Whiteboard",
    shortLabel: "Whiteboard",
    icon: PresentationIcon,
  },
  has_ac: {
    label: "Air conditioning",
    shortLabel: "AC",
    icon: AirVentIcon,
  },
  has_audio_system: {
    label: "Audio system",
    shortLabel: "Audio",
    icon: Volume2Icon,
  },
  has_wifi: {
    label: "Wi-Fi",
    shortLabel: "Wi-Fi",
    icon: WifiIcon,
  },
  has_recording_setup: {
    label: "Recording setup",
    shortLabel: "Recording",
    icon: VideoIcon,
  },
  is_wheelchair_accessible: {
    label: "Wheelchair accessible",
    shortLabel: "Accessible",
    icon: AccessibilityIcon,
  },
}

const timestampFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

export function formatClassroomStatus(status: ClassroomStatus): string {
  return CLASSROOM_STATUS_LABELS[status]
}

export function formatSeatingType(
  seatingType: ClassroomSeatingType | null | undefined
): string {
  if (!seatingType) {
    return "Not specified"
  }
  return CLASSROOM_SEATING_TYPE_LABELS[seatingType] ?? seatingType
}

export function formatClassroomTimestamp(timestamp: string): string {
  if (!timestamp) {
    return "—"
  }
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) {
    return timestamp
  }
  return timestampFormatter.format(parsed)
}

export function getClassroomAmenityHighlights(
  amenities?: ClassroomAmenities | null
): {
  enabledLabels: string[]
  disabledLabels: string[]
  equipmentCount: number
} {
  if (!amenities) {
    return { enabledLabels: [], disabledLabels: [], equipmentCount: 0 }
  }

  const enabledLabels: string[] = []
  const disabledLabels: string[] = []

  for (const key of CLASSROOM_BOOLEAN_AMENITY_KEYS) {
    if (amenities[key] === true) {
      enabledLabels.push(CLASSROOM_BOOLEAN_AMENITY_META[key].shortLabel)
    } else if (amenities[key] === false) {
      disabledLabels.push(CLASSROOM_BOOLEAN_AMENITY_META[key].shortLabel)
    }
  }

  return {
    enabledLabels,
    disabledLabels,
    equipmentCount: amenities.equipment?.length ?? 0,
  }
}

export function ClassroomStatusBadge({
  status,
}: {
  status: ClassroomStatus
}) {
  return <StatusBadge status={formatClassroomStatus(status)} />
}

export function ClassroomCodeBadge({
  code,
  className,
}: {
  code: string
  className?: string
}) {
  return (
    <Badge
      variant="outline"
      className={cn("font-mono text-xs font-medium", className)}
    >
      {code}
    </Badge>
  )
}
