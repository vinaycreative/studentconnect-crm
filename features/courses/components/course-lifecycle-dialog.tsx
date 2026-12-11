"use client"

import { useState } from "react"
import { CircleAlertIcon, Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { getCourseErrorMessage } from "../errors"
import {
  useArchiveCourse,
  useDeactivateCourse,
  useReactivateCourse,
} from "../hooks/use-course-mutations"
import type { AcademicCourse, CourseLifecycleAction } from "../types"

type CourseLifecycleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  course: AcademicCourse | null
  action: CourseLifecycleAction | null
}

function getActionCopy(
  action: CourseLifecycleAction,
  course: AcademicCourse
) {
  switch (action) {
    case "deactivate":
      return {
        title: "Deactivate course",
        description: `Deactivate "${course.name}" (${course.code}). Inactive courses remain visible when filtering for inactive records and can be reactivated later.`,
        confirmLabel: "Deactivate course",
        destructive: false,
      }
    case "reactivate":
      return {
        title: "Reactivate course",
        description: `Reactivate "${course.name}" (${course.code}) so it returns to active status across its configured branches.`,
        confirmLabel: "Reactivate course",
        destructive: false,
      }
    case "archive":
      return {
        title: "Archive course",
        description: `Archive "${course.name}" (${course.code}). Archived courses are excluded from default listings, become read-only, and cannot be restored.`,
        confirmLabel: "Archive course",
        destructive: true,
      }
  }
}

function CourseLifecycleDialogBody({
  course,
  action,
  onOpenChange,
}: {
  course: AcademicCourse
  action: CourseLifecycleAction
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)

  const deactivateMutation = useDeactivateCourse()
  const reactivateMutation = useReactivateCourse()
  const archiveMutation = useArchiveCourse()

  const isPending =
    deactivateMutation.isPending ||
    reactivateMutation.isPending ||
    archiveMutation.isPending

  const copy = getActionCopy(action, course)

  async function handleConfirm() {
    setSubmitError(null)

    try {
      let updated: AcademicCourse
      if (action === "deactivate") {
        updated = await deactivateMutation.mutateAsync(course.id)
        toast.success(`Deactivated "${updated.name}" (${updated.code})`)
      } else if (action === "reactivate") {
        updated = await reactivateMutation.mutateAsync(course.id)
        toast.success(`Reactivated "${updated.name}" (${updated.code})`)
      } else {
        updated = await archiveMutation.mutateAsync(course.id)
        toast.success(`Archived "${updated.name}" (${updated.code})`)
      }
      onOpenChange(false)
    } catch (error) {
      const message = getCourseErrorMessage(
        error,
        "Couldn't update course status."
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogDescription>{copy.description}</DialogDescription>
      </DialogHeader>

      {submitError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant={copy.destructive ? "destructive" : "default"}
          disabled={isPending}
          onClick={() => void handleConfirm()}
        >
          {isPending ? (
            <>
              <Loader2Icon className="animate-spin" />
              Processing…
            </>
          ) : (
            copy.confirmLabel
          )}
        </Button>
      </DialogFooter>
    </>
  )
}

export function CourseLifecycleDialog({
  open,
  onOpenChange,
  course,
  action,
}: CourseLifecycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && course && action ? (
          <CourseLifecycleDialogBody
            key={`${action}:${course.id}`}
            course={course}
            action={action}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
