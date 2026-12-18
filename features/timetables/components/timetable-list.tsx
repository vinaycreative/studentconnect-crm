"use client"

import { EyeIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatTime, getWeekdayName } from "../date-utils"
import type { TimetableDisplayEntry } from "./timetable-week-view"
import { TimetableStatusBadge } from "./timetable-status-badge"

export function TimetableList({ entries, isLoading, onSelect }: {
  entries: TimetableDisplayEntry[]
  isLoading?: boolean
  onSelect?: (entry: TimetableDisplayEntry) => void
}) {
  if (isLoading) return <div className="space-y-2">{Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-11 w-full" />)}</div>
  if (entries.length === 0) return <p className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">No timetables match these filters.</p>
  return <div className="overflow-x-auto rounded-lg border">
    <Table>
      <TableHeader><TableRow><TableHead>Day & time</TableHead><TableHead>Branch / course</TableHead><TableHead>Batch</TableHead><TableHead>Subject</TableHead><TableHead>Teacher</TableHead><TableHead>Room</TableHead><TableHead>Status</TableHead><TableHead className="w-20" /></TableRow></TableHeader>
      <TableBody>{entries.map((entry) => {
        const schedule = entry.schedule
        return <TableRow key={schedule.id}>
          <TableCell><div className="font-medium">{getWeekdayName(schedule.day_of_week)}</div><div className="text-xs text-muted-foreground tabular-nums">{formatTime(schedule.start_time)}–{formatTime(schedule.end_time)}</div></TableCell>
          <TableCell><div>{entry.branchName}</div><div className="text-xs text-muted-foreground">{entry.courseName}</div></TableCell>
          <TableCell><div>{entry.batchName}</div><div className="text-xs text-muted-foreground">{entry.batchCode}</div></TableCell>
          <TableCell>{entry.subjectName}</TableCell>
          <TableCell>{entry.teacherName}</TableCell>
          <TableCell>{entry.roomName}</TableCell>
          <TableCell><TimetableStatusBadge status={schedule.status} /></TableCell>
          <TableCell><Button variant="ghost" size="sm" onClick={() => onSelect?.(entry)}><EyeIcon />View</Button></TableCell>
        </TableRow>
      })}</TableBody>
    </Table>
  </div>
}
