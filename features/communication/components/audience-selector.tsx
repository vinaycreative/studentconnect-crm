"use client"

import { useEffect, useMemo, useState } from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  InfoIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useBatchesList } from "@/features/batches/hooks/use-batches"
import { useBranchesList } from "@/features/branches/hooks/use-branches"
import { useCoursesList } from "@/features/courses/hooks/use-courses"
import { useEnquiriesList } from "@/features/enquiries/hooks/use-enquiries"
import { useAuthorization } from "@/features/institutes"
import { useMembersList } from "@/features/members/hooks/use-members"
import { useStudentsList } from "@/features/students/hooks/use-students"

import { MAX_AUDIENCE_TARGETS } from "../audience.schema"
import type {
  AudienceSelectionValue,
  AudienceTarget,
  SelectedAudienceTarget,
} from "../audience.types"
import {
  canonicalAudienceTargetKey,
  deduplicateSelectedTargets,
} from "../audience.utils"
import type {
  CommunicationChannel,
  CommunicationRecipientCategory,
} from "../communication.types"
import { COMMUNICATION_CHANNELS } from "../constants"
import { getCommunicationErrorMessage } from "../errors"

const CHANNEL_LABELS: Record<
  CommunicationChannel,
  { label: string; hint: string }
> = {
  in_app: {
    label: "In-app",
    hint: "Students and staff/members only.",
  },
  email: {
    label: "Email",
    hint: "Requires valid email and consent/policy eligibility.",
  },
  sms: {
    label: "SMS",
    hint: "Requires valid phone and consent/policy eligibility.",
  },
  whatsapp: {
    label: "WhatsApp",
    hint: "Requires valid phone and consent/policy eligibility.",
  },
}

const RECIPIENT_CATEGORY_LABELS: Record<
  CommunicationRecipientCategory,
  { label: string; hint: string }
> = {
  student: {
    label: "Students",
    hint: "Deduplicated by student record.",
  },
  member: {
    label: "Staff / members",
    hint: "Deduplicated by member record.",
  },
  guardian: {
    label: "Guardians",
    hint: "External channels only; never receives in-app.",
  },
  enquiry: {
    label: "Enquiries",
    hint: "External channels only; requires enquiry permission.",
  },
}

const INDIVIDUAL_PAGE_LIMIT = 20

type IndividualTab = "student" | "member" | "enquiry"

export type AudienceSelectorProps = {
  value: AudienceSelectionValue
  onChange: (next: AudienceSelectionValue) => void
  /** Enable enquiry targets and category when backed by `POST /communication/preview`. */
  allowEnquiries?: boolean
  disabled?: boolean
}

function makeSelectedTarget(
  target: AudienceTarget,
  label: string,
  subtitle?: string
): SelectedAudienceTarget {
  return {
    key: canonicalAudienceTargetKey(target),
    label,
    subtitle,
    target,
  }
}

/**
 * Reusable, controlled communication audience selector.
 *
 * Independent of message composition, template rendering, cost estimation, and
 * submission so it can be shared across manual messages, announcements, and
 * future communication workflows.
 */
export function AudienceSelector({
  value,
  onChange,
  allowEnquiries = false,
  disabled = false,
}: AudienceSelectorProps) {
  const auth = useAuthorization()
  const canAllBranches = auth.isReady && auth.hasAllBranchAccess()
  const canReadBranches =
    auth.isReady &&
    auth.canAccess({ anyPermissions: ["branches.read", "branches.manage"] })
  const canReadCourses =
    auth.isReady &&
    auth.canAccess({
      anyPermissions: ["academic.courses.read", "academic.courses.manage"],
    })
  const canReadBatches =
    auth.isReady &&
    auth.canAccess({
      anyPermissions: ["academic.batches.read", "academic.batches.manage"],
    })
  const canReadStudents =
    auth.isReady &&
    auth.canAccess({
      anyPermissions: ["student.profiles.read", "student.profiles.manage"],
    })
  const canReadMembers =
    auth.isReady &&
    auth.canAccess({ anyPermissions: ["members.read", "members.manage"] })
  const canReadEnquiries =
    allowEnquiries &&
    auth.isReady &&
    auth.canAccess({
      anyPermissions: ["student.enquiries.read", "student.enquiries.manage"],
    })

  const [selectedBranchId, setSelectedBranchId] = useState("")
  const [selectedCourseId, setSelectedCourseId] = useState("")
  const [selectedBatchId, setSelectedBatchId] = useState("")

  const [individualTab, setIndividualTab] = useState<IndividualTab>("student")
  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [pageOffset, setPageOffset] = useState(0)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const branchesQuery = useBranchesList(
    { status: "active", limit: 100, offset: 0 },
    { enabled: canReadBranches }
  )
  const coursesQuery = useCoursesList(
    { status: "active", limit: 100, offset: 0 },
    { enabled: canReadCourses }
  )
  const batchesQuery = useBatchesList(
    {
      include_archived: false,
      branch_id: selectedBranchId || undefined,
      course_id: selectedCourseId || undefined,
      limit: 100,
      offset: 0,
    },
    { enabled: canReadBatches }
  )

  const studentsQuery = useStudentsList(
    {
      search: debouncedSearch || undefined,
      status: "active",
      limit: INDIVIDUAL_PAGE_LIMIT,
      offset: pageOffset,
    },
    { enabled: canReadStudents && individualTab === "student" }
  )
  const membersQuery = useMembersList(
    {
      search: debouncedSearch || undefined,
      status: "active",
      limit: INDIVIDUAL_PAGE_LIMIT,
      offset: pageOffset,
    },
    { enabled: canReadMembers && individualTab === "member" }
  )
  const enquiriesQuery = useEnquiriesList(
    {
      search: debouncedSearch || undefined,
      limit: INDIVIDUAL_PAGE_LIMIT,
      offset: pageOffset,
    },
    { enabled: canReadEnquiries && individualTab === "enquiry" }
  )

  const branches = useMemo(
    () => branchesQuery.data?.data.branches ?? [],
    [branchesQuery.data]
  )
  const courses = useMemo(
    () => coursesQuery.data?.data.courses ?? [],
    [coursesQuery.data]
  )
  const batches = useMemo(
    () => batchesQuery.data?.data.batches ?? [],
    [batchesQuery.data]
  )

  const selectedKeys = useMemo(
    () => new Set(value.targets.map((item) => item.key)),
    [value.targets]
  )
  const atLimit = value.targets.length >= MAX_AUDIENCE_TARGETS

  const addTargets = (items: SelectedAudienceTarget[]) => {
    if (disabled || items.length === 0) return
    const merged = deduplicateSelectedTargets([...value.targets, ...items])
    if (merged.length > MAX_AUDIENCE_TARGETS) return
    onChange({ ...value, targets: merged })
  }

  const removeTarget = (key: string) => {
    if (disabled) return
    onChange({
      ...value,
      targets: value.targets.filter((item) => item.key !== key),
    })
  }

  const clearTargets = () => {
    if (disabled) return
    onChange({ ...value, targets: [] })
  }

  const toggleChannel = (channel: CommunicationChannel, checked: boolean) => {
    if (disabled) return
    const next = checked
      ? Array.from(new Set([...value.channels, channel]))
      : value.channels.filter((item) => item !== channel)
    onChange({ ...value, channels: next })
  }

  const toggleCategory = (
    category: CommunicationRecipientCategory,
    checked: boolean
  ) => {
    if (disabled) return
    const next = checked
      ? Array.from(new Set([...value.recipient_categories, category]))
      : value.recipient_categories.filter((item) => item !== category)
    onChange({ ...value, recipient_categories: next })
  }

  const handleTabChange = (nextTab: IndividualTab) => {
    setIndividualTab(nextTab)
    setPageOffset(0)
  }

  const handleSearchChange = (nextValue: string) => {
    setSearchInput(nextValue)
    setPageOffset(0)
  }

  const handleAddBranchTarget = (
    audienceType: "branch_students" | "branch_staff" | "branch_enquiries"
  ) => {
    const branch = branches.find((item) => item.id === selectedBranchId)
    if (!branch) return
    const labelPrefix =
      audienceType === "branch_students"
        ? "Branch students"
        : audienceType === "branch_staff"
          ? "Branch staff"
          : "Branch enquiries"
    addTargets([
      makeSelectedTarget(
        { audience_type: audienceType, branch_id: branch.id },
        `${labelPrefix}: ${branch.name}`,
        branch.code
      ),
    ])
  }

  const handleAddCourseTarget = () => {
    const course = courses.find((item) => item.id === selectedCourseId)
    if (!course) return
    addTargets([
      makeSelectedTarget(
        { audience_type: "course", course_id: course.id },
        `Course: ${course.name}`,
        course.code
      ),
    ])
  }

  const handleAddBatchTarget = () => {
    const batch = batches.find((item) => item.id === selectedBatchId)
    if (!batch) return
    addTargets([
      makeSelectedTarget(
        { audience_type: "batch", batch_id: batch.id },
        `Batch: ${batch.name}`,
        `${batch.branch.name} · ${batch.course.name}`
      ),
    ])
  }

  const availableCategories: CommunicationRecipientCategory[] = canReadEnquiries
    ? ["student", "member", "guardian", "enquiry"]
    : ["student", "member", "guardian"]

  const instituteWideOptions: Array<{
    type: "all_students" | "all_staff" | "all_members" | "all_enquiries"
    label: string
    subtitle: string
  }> = [
    {
      type: "all_students",
      label: "All students",
      subtitle: "All active students across the institute",
    },
    {
      type: "all_staff",
      label: "All staff",
      subtitle: "All active staff members across the institute",
    },
    {
      type: "all_members",
      label: "All members",
      subtitle: "All active institute members",
    },
    ...(canReadEnquiries
      ? [
          {
            type: "all_enquiries" as const,
            label: "All enquiries",
            subtitle: "All enquiries across the institute",
          },
        ]
      : []),
  ]

  const hasGuardianOrEnquiryWithInApp =
    value.channels.includes("in_app") &&
    (value.recipient_categories.includes("guardian") ||
      value.recipient_categories.includes("enquiry"))

  const students = studentsQuery.data?.data.students ?? []
  const studentsTotal = studentsQuery.data?.pagination.total ?? 0
  const members = membersQuery.data?.data.members ?? []
  const membersTotal = membersQuery.data?.pagination.total ?? 0
  const enquiries = enquiriesQuery.data?.data.enquiries ?? []
  const enquiriesTotal = enquiriesQuery.data?.pagination.total ?? 0

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Channel &amp; recipient context
          </CardTitle>
          <CardDescription>
            Eligibility varies by channel and recipient category. Changing these
            settings invalidates any previous preview.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2.5">
            <FieldLabel>Channels</FieldLabel>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {COMMUNICATION_CHANNELS.map((channel) => {
                const checked = value.channels.includes(channel)
                const meta = CHANNEL_LABELS[channel]
                return (
                  <label
                    key={channel}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/40"
                  >
                    <Checkbox
                      checked={checked}
                      disabled={disabled}
                      onCheckedChange={(nextChecked) =>
                        toggleChannel(channel, nextChecked === true)
                      }
                      aria-label={meta.label}
                    />
                    <span className="space-y-0.5 leading-tight">
                      <span className="block font-medium">{meta.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {meta.hint}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <FieldLabel>Recipient categories</FieldLabel>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {availableCategories.map((category) => {
                const checked = value.recipient_categories.includes(category)
                const meta = RECIPIENT_CATEGORY_LABELS[category]
                return (
                  <label
                    key={category}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/40"
                  >
                    <Checkbox
                      checked={checked}
                      disabled={disabled}
                      onCheckedChange={(nextChecked) =>
                        toggleCategory(category, nextChecked === true)
                      }
                      aria-label={meta.label}
                    />
                    <span className="space-y-0.5 leading-tight">
                      <span className="block font-medium">{meta.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {meta.hint}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
            {hasGuardianOrEnquiryWithInApp ? (
              <Alert>
                <InfoIcon />
                <AlertDescription>
                  Guardians and enquiries cannot receive in-app notifications.
                  The backend will report{" "}
                  <code className="font-mono text-xs">
                    UNSUPPORTED_RECIPIENT_CHANNEL
                  </code>{" "}
                  for those pairs during resolution.
                </AlertDescription>
              </Alert>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Group &amp; filtered targets</CardTitle>
          <CardDescription>
            Add backend audience descriptors without loading full recipient
            lists into the browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <FieldLabel>Institute-wide groups</FieldLabel>
            {canAllBranches ? (
              <div className="flex flex-wrap gap-2">
                {instituteWideOptions.map((option) => {
                  const targetKey = canonicalAudienceTargetKey({
                    audience_type: option.type,
                  })
                  const isSelected = selectedKeys.has(targetKey)
                  return (
                    <Button
                      key={option.type}
                      type="button"
                      variant={isSelected ? "secondary" : "outline"}
                      size="sm"
                      disabled={disabled || isSelected || atLimit}
                      onClick={() =>
                        addTargets([
                          makeSelectedTarget(
                            { audience_type: option.type },
                            option.label,
                            option.subtitle
                          ),
                        ])
                      }
                    >
                      <PlusIcon />
                      {option.label}
                      {isSelected ? " (added)" : ""}
                    </Button>
                  )
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Institute-wide targets require all-branch access. Use branch,
                course, batch, or individual targets within your assigned scope.
              </p>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Field>
              <FieldLabel>Branch</FieldLabel>
              <Select
                value={selectedBranchId || "none"}
                onValueChange={(nextValue) => {
                  const id = nextValue === "none" ? "" : (nextValue ?? "")
                  setSelectedBranchId(id)
                  setSelectedBatchId("")
                }}
                disabled={disabled || !canReadBranches}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select a branch…</SelectItem>
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!canReadBranches ? (
                <FieldDescription>
                  Requires branch read permission.
                </FieldDescription>
              ) : (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={disabled || !selectedBranchId || atLimit}
                    onClick={() => handleAddBranchTarget("branch_students")}
                  >
                    <PlusIcon />
                    Students
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={disabled || !selectedBranchId || atLimit}
                    onClick={() => handleAddBranchTarget("branch_staff")}
                  >
                    <PlusIcon />
                    Staff
                  </Button>
                  {canReadEnquiries ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={disabled || !selectedBranchId || atLimit}
                      onClick={() => handleAddBranchTarget("branch_enquiries")}
                    >
                      <PlusIcon />
                      Enquiries
                    </Button>
                  ) : null}
                </div>
              )}
            </Field>

            <Field>
              <FieldLabel>Course</FieldLabel>
              <Select
                value={selectedCourseId || "none"}
                onValueChange={(nextValue) => {
                  const id = nextValue === "none" ? "" : (nextValue ?? "")
                  setSelectedCourseId(id)
                  setSelectedBatchId("")
                }}
                disabled={disabled || !canReadCourses}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose course" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select a course…</SelectItem>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!canReadCourses ? (
                <FieldDescription>
                  Requires course read permission.
                </FieldDescription>
              ) : (
                <div className="pt-1">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={disabled || !selectedCourseId || atLimit}
                    onClick={handleAddCourseTarget}
                  >
                    <PlusIcon />
                    Add course
                  </Button>
                </div>
              )}
            </Field>

            <Field>
              <FieldLabel>Batch</FieldLabel>
              <Select
                value={selectedBatchId || "none"}
                onValueChange={(nextValue) => {
                  setSelectedBatchId(
                    nextValue === "none" ? "" : (nextValue ?? "")
                  )
                }}
                disabled={disabled || !canReadBatches}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose batch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select a batch…</SelectItem>
                  {batches.map((batch) => (
                    <SelectItem key={batch.id} value={batch.id}>
                      {batch.name} ({batch.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!canReadBatches ? (
                <FieldDescription>
                  Requires batch read permission.
                </FieldDescription>
              ) : (
                <div className="pt-1">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={disabled || !selectedBatchId || atLimit}
                    onClick={handleAddBatchTarget}
                  >
                    <PlusIcon />
                    Add batch
                  </Button>
                </div>
              )}
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Individual recipients</CardTitle>
              <CardDescription>
                Server-side search and pagination preserve your selected list.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="xs"
                variant={individualTab === "student" ? "default" : "outline"}
                onClick={() => handleTabChange("student")}
              >
                Students
              </Button>
              <Button
                type="button"
                size="xs"
                variant={individualTab === "member" ? "default" : "outline"}
                onClick={() => handleTabChange("member")}
              >
                Staff / members
              </Button>
              {canReadEnquiries ? (
                <Button
                  type="button"
                  size="xs"
                  variant={individualTab === "enquiry" ? "default" : "outline"}
                  onClick={() => handleTabChange("enquiry")}
                >
                  Enquiries
                </Button>
              ) : null}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              maxLength={120}
              disabled={disabled}
              placeholder={
                individualTab === "student"
                  ? "Search students by name, code, email, or phone…"
                  : individualTab === "member"
                    ? "Search staff/members by name, email, or phone…"
                    : "Search enquiries by name, code, email, or phone…"
              }
              value={searchInput}
              onChange={(event) => handleSearchChange(event.target.value)}
            />
          </div>

          {individualTab === "student" ? (
            !canReadStudents ? (
              <p className="text-sm text-muted-foreground">
                Student search requires{" "}
                <code className="font-mono text-xs">student.profiles.read</code>.
              </p>
            ) : studentsQuery.isPending ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : studentsQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>Couldn&apos;t load students</AlertTitle>
                <AlertDescription>
                  {getCommunicationErrorMessage(studentsQuery.error)}
                </AlertDescription>
              </Alert>
            ) : students.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No active students match your search.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="divide-y rounded-lg border">
                  {students.map((student) => {
                    const name = [student.first_name, student.last_name]
                      .filter(Boolean)
                      .join(" ")
                    const target: AudienceTarget = {
                      audience_type: "student",
                      student_id: student.id,
                    }
                    const key = canonicalAudienceTargetKey(target)
                    const isSelected = selectedKeys.has(key)
                    const contact = [student.email, student.phone]
                      .filter(Boolean)
                      .join(" · ")
                    return (
                      <div
                        key={student.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {name}{" "}
                            <span className="font-mono text-xs font-normal text-muted-foreground">
                              {student.student_code}
                            </span>
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {contact || "No email or phone recorded"}
                            {student.guardian_details.length > 0
                              ? ` · ${student.guardian_details.length} guardian${student.guardian_details.length === 1 ? "" : "s"}`
                              : ""}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          variant={isSelected ? "secondary" : "outline"}
                          disabled={disabled || (!isSelected && atLimit)}
                          onClick={() =>
                            isSelected
                              ? removeTarget(key)
                              : addTargets([
                                  makeSelectedTarget(
                                    target,
                                    name,
                                    student.student_code
                                  ),
                                ])
                          }
                        >
                          {isSelected ? "Remove" : "Select"}
                        </Button>
                      </div>
                    )
                  })}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Showing {pageOffset + 1}–
                    {Math.min(pageOffset + students.length, studentsTotal)} of{" "}
                    {studentsTotal}
                  </span>
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={pageOffset === 0 || studentsQuery.isFetching}
                      onClick={() =>
                        setPageOffset(Math.max(0, pageOffset - INDIVIDUAL_PAGE_LIMIT))
                      }
                    >
                      <ChevronLeftIcon />
                      Prev
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={
                        pageOffset + INDIVIDUAL_PAGE_LIMIT >= studentsTotal ||
                        studentsQuery.isFetching
                      }
                      onClick={() => setPageOffset(pageOffset + INDIVIDUAL_PAGE_LIMIT)}
                    >
                      Next
                      <ChevronRightIcon />
                    </Button>
                  </div>
                </div>
              </div>
            )
          ) : individualTab === "member" ? (
            !canReadMembers ? (
              <p className="text-sm text-muted-foreground">
                Staff search requires{" "}
                <code className="font-mono text-xs">members.read</code>.
              </p>
            ) : membersQuery.isPending ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : membersQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>Couldn&apos;t load staff/members</AlertTitle>
                <AlertDescription>
                  {getCommunicationErrorMessage(membersQuery.error)}
                </AlertDescription>
              </Alert>
            ) : members.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No active staff/members match your search.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="divide-y rounded-lg border">
                  {members.map((member) => {
                    const name = [member.first_name, member.last_name]
                      .filter(Boolean)
                      .join(" ")
                    const target: AudienceTarget = {
                      audience_type: "member",
                      member_id: member.id,
                    }
                    const key = canonicalAudienceTargetKey(target)
                    const isSelected = selectedKeys.has(key)
                    const roleNames = member.roles
                      .map((role) => role.name)
                      .join(", ")
                    const contact = [member.email, member.phone]
                      .filter(Boolean)
                      .join(" · ")
                    return (
                      <div
                        key={member.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {roleNames ? `${roleNames} · ` : ""}
                            {contact || "No email or phone recorded"}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          variant={isSelected ? "secondary" : "outline"}
                          disabled={disabled || (!isSelected && atLimit)}
                          onClick={() =>
                            isSelected
                              ? removeTarget(key)
                              : addTargets([
                                  makeSelectedTarget(
                                    target,
                                    name,
                                    roleNames || "Member"
                                  ),
                                ])
                          }
                        >
                          {isSelected ? "Remove" : "Select"}
                        </Button>
                      </div>
                    )
                  })}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Showing {pageOffset + 1}–
                    {Math.min(pageOffset + members.length, membersTotal)} of{" "}
                    {membersTotal}
                  </span>
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={pageOffset === 0 || membersQuery.isFetching}
                      onClick={() =>
                        setPageOffset(Math.max(0, pageOffset - INDIVIDUAL_PAGE_LIMIT))
                      }
                    >
                      <ChevronLeftIcon />
                      Prev
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={
                        pageOffset + INDIVIDUAL_PAGE_LIMIT >= membersTotal ||
                        membersQuery.isFetching
                      }
                      onClick={() => setPageOffset(pageOffset + INDIVIDUAL_PAGE_LIMIT)}
                    >
                      Next
                      <ChevronRightIcon />
                    </Button>
                  </div>
                </div>
              </div>
            )
          ) : enquiriesQuery.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : enquiriesQuery.isError ? (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertTitle>Couldn&apos;t load enquiries</AlertTitle>
              <AlertDescription>
                {getCommunicationErrorMessage(enquiriesQuery.error)}
              </AlertDescription>
            </Alert>
          ) : enquiries.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No enquiries match your search.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="divide-y rounded-lg border">
                {enquiries.map((enquiry) => {
                  const target: AudienceTarget = {
                    audience_type: "enquiry",
                    enquiry_id: enquiry.id,
                  }
                  const key = canonicalAudienceTargetKey(target)
                  const isSelected = selectedKeys.has(key)
                  const contact = [enquiry.email, enquiry.phone]
                    .filter(Boolean)
                    .join(" · ")
                  return (
                    <div
                      key={enquiry.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {enquiry.student_name}{" "}
                          <span className="font-mono text-xs font-normal text-muted-foreground">
                            {enquiry.enquiry_code}
                          </span>
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {enquiry.status.replaceAll("_", " ")} ·{" "}
                          {contact || "No email or phone recorded"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="xs"
                        variant={isSelected ? "secondary" : "outline"}
                        disabled={disabled || (!isSelected && atLimit)}
                        onClick={() =>
                          isSelected
                            ? removeTarget(key)
                            : addTargets([
                                makeSelectedTarget(
                                  target,
                                  enquiry.student_name,
                                  enquiry.enquiry_code
                                ),
                              ])
                        }
                      >
                        {isSelected ? "Remove" : "Select"}
                      </Button>
                    </div>
                  )
                })}
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Showing {pageOffset + 1}–
                  {Math.min(pageOffset + enquiries.length, enquiriesTotal)} of{" "}
                  {enquiriesTotal}
                </span>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={pageOffset === 0 || enquiriesQuery.isFetching}
                    onClick={() =>
                      setPageOffset(Math.max(0, pageOffset - INDIVIDUAL_PAGE_LIMIT))
                    }
                  >
                    <ChevronLeftIcon />
                    Prev
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={
                      pageOffset + INDIVIDUAL_PAGE_LIMIT >= enquiriesTotal ||
                      enquiriesQuery.isFetching
                    }
                    onClick={() => setPageOffset(pageOffset + INDIVIDUAL_PAGE_LIMIT)}
                  >
                    Next
                    <ChevronRightIcon />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Selected targets ({value.targets.length}/{MAX_AUDIENCE_TARGETS})
              </CardTitle>
              <CardDescription>
                Overlapping targets are deduplicated by the backend using union
                semantics.
              </CardDescription>
            </div>
            {value.targets.length > 0 ? (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={disabled}
                onClick={clearTargets}
              >
                <Trash2Icon />
                Clear all
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {value.targets.length === 0 ? (
            <div className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
              Add one or more group or individual targets above.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {value.targets.map((item) => (
                <Badge
                  key={item.key}
                  variant="secondary"
                  className="max-w-full gap-1.5 py-1 pr-1.5 pl-2.5 text-xs font-normal"
                >
                  <span className="truncate font-medium">{item.label}</span>
                  {item.subtitle ? (
                    <span className="truncate text-muted-foreground">
                      · {item.subtitle}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => removeTarget(item.key)}
                    aria-label={`Remove ${item.label}`}
                    className="rounded-sm p-0.5 text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <XIcon className="size-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
          {atLimit ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Maximum of {MAX_AUDIENCE_TARGETS} audience targets reached.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
