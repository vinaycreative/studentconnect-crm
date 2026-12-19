"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useQueries } from "@tanstack/react-query"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  InfoIcon,
  Loader2Icon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useBatchesList } from "@/features/batches"
import { useBranchesList } from "@/features/branches"
import { courseQueryKeys, useCoursesList } from "@/features/courses"
import { getCourseSubjects } from "@/features/courses/api"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
} from "@/features/institutes"
import {
  instituteDateTimeToIso,
  localDate,
  localDateTime,
} from "@/features/lectures/date-utils"
import { useSubjectsList } from "@/features/subjects"
import { getDateInTimezone } from "@/features/timetables/date-utils"
import { cn } from "@/lib/utils"

import {
  configureExamRankings,
  configureOnlineExam,
  createExam,
  replaceExamBatches,
  replaceExamPapers,
  scheduleExam,
  updateExam,
} from "../api"
import { getExamErrorMessage } from "../errors"
import { useExamDetails } from "../hooks/use-exam-details"
import { refreshExamQueries } from "../hooks/use-exam-mutations"
import {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveExamCapabilities,
} from "../permissions"
import {
  ANSWER_VISIBILITIES,
  EXAM_BATCHES_MAX_COUNT,
  EXAM_DESCRIPTION_MAX_LENGTH,
  EXAM_KINDS,
  EXAM_MAX_MARKS_LIMIT,
  EXAM_NAME_MAX_LENGTH,
  EXAM_PAPERS_MAX_COUNT,
  EXAM_PAPER_INSTRUCTIONS_MAX_LENGTH,
  EXAM_PAPER_TITLE_MAX_LENGTH,
  EXAM_TYPES,
  RANKING_SCOPES,
  RANKING_VISIBILITIES,
  RESULT_VISIBILITIES,
  getExamKind,
} from "../schema"
import {
  ANSWER_VISIBILITY_LABELS,
  EXAM_KIND_DESCRIPTIONS,
  EXAM_KIND_LABELS,
  EXAM_TYPE_LABELS,
  RANKING_SCOPE_LABELS,
  RANKING_VISIBILITY_LABELS,
  RESULT_VISIBILITY_LABELS,
  type AcademicExam,
  type AnswerVisibility,
  type ExamKind,
  type ExamPaperInput,
  type ExamType,
  type RankingScope,
  type RankingVisibility,
  type ResultVisibility,
} from "../types"
import { useQueryClient } from "@tanstack/react-query"
import {
  ExamKindBadge,
  formatAttempts,
  formatDuration,
  formatExamDateRange,
  formatMarks,
} from "./exam-status-badge"

type PaperDraft = {
  key: string
  subject_id: string
  title: string
  max_marks: string
  passing_marks: string
  starts_at: string
  ends_at: string
  instructions: string
}

type WizardState = {
  kind: ExamKind
  name: string
  examType: ExamType
  description: string
  startDate: string
  endDate: string
  batchIds: string[]
  papers: PaperDraft[]
  // Online settings (ignored for offline)
  availabilityStart: string
  availabilityEnd: string
  durationMinutes: string
  maxAttempts: string
  shuffleQuestions: boolean
  shuffleOptions: boolean
  resultVisibility: ResultVisibility
  answerVisibility: AnswerVisibility
  // Ranking settings (ignored & cleared for practice)
  rankingsEnabled: boolean
  rankingScopes: RankingScope[]
  rankingVisibility: RankingVisibility
}

const NO_SUBJECT = "__none__"
const STEPS = [
  { id: 1, label: "Details" },
  { id: 2, label: "Configuration" },
  { id: 3, label: "Review & Publish" },
] as const

function newPaperKey() {
  return `paper-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function emptyPaper(): PaperDraft {
  return {
    key: newPaperKey(),
    subject_id: NO_SUBJECT,
    title: "",
    max_marks: "100",
    passing_marks: "",
    starts_at: "",
    ends_at: "",
    instructions: "",
  }
}

function toLocalInput(value: string | null | undefined, tz: string) {
  if (!value) return ""
  try {
    return localDateTime(value, tz)
  } catch {
    return ""
  }
}

function createInitialState(
  tz: string,
  initialKind: ExamKind = "offline"
): WizardState {
  const today = getDateInTimezone(tz)
  return {
    kind: initialKind,
    name: "",
    examType: initialKind === "practice" ? "mock_test" : "unit_test",
    description: "",
    startDate: today,
    endDate: today,
    batchIds: [],
    papers: [emptyPaper()],
    availabilityStart: `${today}T09:00`,
    availabilityEnd: `${today}T21:00`,
    durationMinutes: initialKind === "offline" ? "" : "60",
    maxAttempts: initialKind === "practice" ? "0" : "1",
    shuffleQuestions: false,
    shuffleOptions: false,
    resultVisibility:
      initialKind === "practice" ? "immediate_score" : "after_publication",
    answerVisibility:
      initialKind === "practice" ? "after_submission" : "after_publication",
    rankingsEnabled: false,
    rankingScopes: [],
    rankingVisibility: "private",
  }
}

function stateFromExam(
  exam: AcademicExam,
  tz: string,
  isDuplicate: boolean
): WizardState {
  const kind = getExamKind(exam)
  const isPractice = kind === "practice"
  return {
    kind,
    name: isDuplicate ? `${exam.name} (Copy)` : exam.name,
    examType: exam.exam_type,
    description: exam.description ?? "",
    startDate: exam.start_date,
    endDate: exam.end_date,
    batchIds: exam.batches.map((b) => b.id),
    papers:
      exam.papers.length > 0
        ? exam.papers.map((paper) => ({
            key: isDuplicate ? newPaperKey() : paper.id,
            subject_id: paper.subject_id ?? NO_SUBJECT,
            title: paper.title,
            max_marks: String(paper.max_marks),
            passing_marks:
              paper.passing_marks === null ? "" : String(paper.passing_marks),
            starts_at: toLocalInput(paper.starts_at, tz),
            ends_at: toLocalInput(paper.ends_at, tz),
            instructions: paper.instructions ?? "",
          }))
        : [emptyPaper()],
    availabilityStart:
      toLocalInput(exam.availability_starts_at, tz) ||
      `${exam.start_date}T09:00`,
    availabilityEnd:
      toLocalInput(exam.availability_ends_at, tz) || `${exam.end_date}T21:00`,
    durationMinutes: exam.duration_minutes ? String(exam.duration_minutes) : "",
    maxAttempts:
      kind === "online_competitive" ? "1" : String(exam.max_attempts ?? 0),
    shuffleQuestions: exam.shuffle_questions,
    shuffleOptions: exam.shuffle_options,
    resultVisibility: exam.result_visibility,
    answerVisibility: exam.answer_visibility,
    rankingsEnabled: isPractice ? false : exam.rankings_enabled,
    rankingScopes: isPractice ? [] : [...exam.ranking_scopes],
    rankingVisibility: isPractice ? "private" : exam.ranking_visibility,
  }
}

export function ExamCreationWizard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { activeInstitute, instituteId, isReady, isSwitching } = useInstitute()
  const auth = useAuthorization()
  const entitlements = useInstituteEntitlements()

  const timezone = activeInstitute?.timezone || "UTC"
  const timezoneLabel = timezone.replaceAll("_", " ")

  const draftIdParam = searchParams.get("draft")
  const duplicateIdParam = searchParams.get("duplicate")
  const kindParam = searchParams.get("kind")
  const initialKind: ExamKind = EXAM_KINDS.includes(kindParam as ExamKind)
    ? (kindParam as ExamKind)
    : "offline"

  const sourceExamId = draftIdParam ?? duplicateIdParam
  const sourceQuery = useExamDetails(sourceExamId, {
    enabled: Boolean(sourceExamId),
  })

  const capabilities = useMemo(
    () =>
      resolveExamCapabilities({
        auth: auth.authorization,
        institute: activeInstitute,
        academicEntitlement: entitlements.getEntitlement(
          ACADEMIC_ENABLED_FEATURE_KEY
        ),
        hasResolvedEntitlements: entitlements.hasResolved,
        businessOperationsEnabled: entitlements.businessOperationsEnabled,
      }),
    [activeInstitute, auth.authorization, entitlements]
  )

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [state, setState] = useState<WizardState>(() =>
    createInitialState(timezone, initialKind)
  )
  const [hydratedSourceKey, setHydratedSourceKey] = useState<string | null>(null)
  const [isDirty, setIsDirty] = useState(false)
  const [stepError, setStepError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Step 1 batch filters
  const [branchFilter, setBranchFilter] = useState("all")
  const [courseFilter, setCourseFilter] = useState("all")
  const [batchSearch, setBatchSearch] = useState("")

  // Hydrate once when editing draft or duplicating an existing exam
  if (
    sourceExamId &&
    sourceQuery.data &&
    hydratedSourceKey !== `${sourceExamId}:${draftIdParam ? "edit" : "dup"}`
  ) {
    const key = `${sourceExamId}:${draftIdParam ? "edit" : "dup"}`
    setHydratedSourceKey(key)
    setState(stateFromExam(sourceQuery.data, timezone, Boolean(duplicateIdParam)))
    setIsDirty(Boolean(duplicateIdParam))
  }

  // Warn user before accidentally losing unsaved changes on tab close/refresh
  useEffect(() => {
    if (!isDirty || isSubmitting) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [isDirty, isSubmitting])

  const branchesQuery = useBranchesList(
    { limit: 100 },
    { enabled: capabilities.canReadBranches }
  )
  const coursesQuery = useCoursesList(
    { limit: 100 },
    { enabled: capabilities.canReadCourses }
  )
  const batchesQuery = useBatchesList(
    {
      limit: 100,
      ...(branchFilter !== "all" ? { branch_id: branchFilter } : {}),
      ...(courseFilter !== "all" ? { course_id: courseFilter } : {}),
    },
    { enabled: capabilities.canReadBatches }
  )
  const subjectsQuery = useSubjectsList(
    { status: "active", limit: 100 },
    { enabled: capabilities.canReadSubjects }
  )

  const allBatches = useMemo(
    () => batchesQuery.data?.data.batches ?? [],
    [batchesQuery.data?.data.batches]
  )

  const selectedCourseIds = useMemo(() => {
    const ids = new Set<string>()
    for (const id of state.batchIds) {
      const batch = allBatches.find((b) => b.id === id)
      if (batch) ids.add(batch.course_id)
      const fromSource = sourceQuery.data?.batches.find((b) => b.id === id)
      if (fromSource) ids.add(fromSource.course_id)
    }
    return [...ids]
  }, [allBatches, sourceQuery.data?.batches, state.batchIds])

  const courseSubjectsQueries = useQueries({
    queries: selectedCourseIds.map((courseId) => ({
      queryKey: courseQueryKeys.subjects(instituteId, courseId),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        getCourseSubjects(instituteId!, courseId, { signal }),
      enabled:
        Boolean(instituteId) &&
        isReady &&
        !isSwitching &&
        capabilities.canReadCourses &&
        selectedCourseIds.length > 0,
      staleTime: 30_000,
    })),
  })

  const subjectLookup = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>()
    for (const subject of subjectsQuery.data?.data.subjects ?? []) {
      map.set(subject.id, {
        id: subject.id,
        code: subject.code,
        name: subject.name,
      })
    }
    for (const query of courseSubjectsQueries) {
      for (const item of query.data?.subjects ?? []) {
        if (!map.has(item.subject_id)) {
          map.set(item.subject_id, {
            id: item.subject_id,
            code: item.code,
            name: item.name,
          })
        }
      }
    }
    return map
  }, [courseSubjectsQueries, subjectsQuery.data?.data.subjects])

  const compatibleSubjectIds = useMemo(() => {
    if (selectedCourseIds.length === 0 || !capabilities.canReadCourses) return null
    if (courseSubjectsQueries.some((q) => !q.isSuccess)) return null
    const sets = courseSubjectsQueries.map(
      (q) =>
        new Set(
          (q.data?.subjects ?? [])
            .filter((s) => s.status === "active")
            .map((s) => s.subject_id)
        )
    )
    const [first, ...rest] = sets
    if (!first) return new Set<string>()
    return new Set([...first].filter((id) => rest.every((set) => set.has(id))))
  }, [capabilities.canReadCourses, courseSubjectsQueries, selectedCourseIds.length])

  const selectableSubjects = useMemo(() => {
    const all = [...subjectLookup.values()].sort((a, b) =>
      a.name.localeCompare(b.name)
    )
    if (!compatibleSubjectIds) return all
    return all.filter((s) => compatibleSubjectIds.has(s.id))
  }, [compatibleSubjectIds, subjectLookup])

  const filteredBatchOptions = useMemo(() => {
    const q = batchSearch.trim().toLowerCase()
    const list = allBatches.filter(
      (batch) =>
        (batch.status === "upcoming" || batch.status === "active") &&
        batch.course.status === "active"
    )
    if (!q) return list
    return list.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.course.name.toLowerCase().includes(q) ||
        b.branch.name.toLowerCase().includes(q)
    )
  }, [allBatches, batchSearch])

  const isEditingDraft = Boolean(draftIdParam)
  const isOnline = state.kind !== "offline"
  const isPractice = state.kind === "practice"
  const isCompetitive = state.kind === "online_competitive"

  function updateState(patch: Partial<WizardState>) {
    setState((prev) => ({ ...prev, ...patch }))
    setIsDirty(true)
    setStepError(null)
  }

  /**
   * Handle examination kind changes cleanly WITHOUT retaining incompatible settings.
   */
  function handleKindChange(nextKind: ExamKind) {
    if (nextKind === state.kind || isEditingDraft) return
    setStepError(null)
    setIsDirty(true)
    setState((prev) => {
      if (nextKind === "practice") {
        // Clear ALL ranking & reward settings; set practice-friendly defaults
        return {
          ...prev,
          kind: nextKind,
          maxAttempts: "0",
          resultVisibility: "immediate_score",
          answerVisibility: "after_submission",
          rankingsEnabled: false,
          rankingScopes: [],
          rankingVisibility: "private",
          durationMinutes: prev.durationMinutes || "45",
        }
      }
      if (nextKind === "online_competitive") {
        return {
          ...prev,
          kind: nextKind,
          maxAttempts: "1",
          resultVisibility: "after_publication",
          answerVisibility: "after_publication",
          durationMinutes: prev.durationMinutes || "60",
        }
      }
      // Offline
      return {
        ...prev,
        kind: nextKind,
        durationMinutes: "",
        maxAttempts: "1",
        shuffleQuestions: false,
        shuffleOptions: false,
        resultVisibility: "after_publication",
        answerVisibility: "after_publication",
      }
    })
  }

  function toggleBatch(batchId: string, checked: boolean) {
    setIsDirty(true)
    setStepError(null)
    setState((prev) => {
      if (checked) {
        if (prev.batchIds.includes(batchId)) return prev
        if (prev.batchIds.length >= EXAM_BATCHES_MAX_COUNT) {
          setStepError(
            `At most ${EXAM_BATCHES_MAX_COUNT} participating batches can be assigned.`
          )
          return prev
        }
        return { ...prev, batchIds: [...prev.batchIds, batchId] }
      }
      return { ...prev, batchIds: prev.batchIds.filter((id) => id !== batchId) }
    })
  }

  function updatePaper(key: string, patch: Partial<PaperDraft>) {
    setIsDirty(true)
    setStepError(null)
    setState((prev) => ({
      ...prev,
      papers: prev.papers.map((p) => (p.key === key ? { ...p, ...patch } : p)),
    }))
  }

  function addPaper() {
    if (state.papers.length >= EXAM_PAPERS_MAX_COUNT) return
    setIsDirty(true)
    setState((prev) => ({ ...prev, papers: [...prev.papers, emptyPaper()] }))
  }

  function removePaper(key: string) {
    setIsDirty(true)
    setState((prev) => ({
      ...prev,
      papers: prev.papers.filter((p) => p.key !== key),
    }))
  }

  function validateStep1(): string | null {
    if (!state.name.trim()) return "Examination name is required."
    if (state.name.trim().length > EXAM_NAME_MAX_LENGTH) {
      return `Examination name must be at most ${EXAM_NAME_MAX_LENGTH} characters.`
    }
    if (!state.startDate || !state.endDate) {
      return "Start and end dates are required."
    }
    if (state.endDate < state.startDate) {
      return "End date must be on or after the start date."
    }
    return null
  }

  function buildValidatedPapers(): { papers?: ExamPaperInput[]; error?: string } {
    const out: ExamPaperInput[] = []
    for (let i = 0; i < state.papers.length; i++) {
      const p = state.papers[i]
      const title = p.title.trim()
      if (!title) return { error: `Paper ${i + 1}: title is required.` }
      const maxMarks = Number(p.max_marks)
      if (!Number.isFinite(maxMarks) || maxMarks <= 0 || maxMarks > EXAM_MAX_MARKS_LIMIT) {
        return { error: `Paper ${i + 1}: enter valid max marks.` }
      }
      let passingMarks: number | null = null
      if (p.passing_marks.trim() !== "") {
        const parsed = Number(p.passing_marks)
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > maxMarks) {
          return { error: `Paper ${i + 1}: passing marks must be between 0 and max marks.` }
        }
        passingMarks = parsed
      }
      const hasStart = p.starts_at.trim() !== ""
      const hasEnd = p.ends_at.trim() !== ""
      if (hasStart !== hasEnd) {
        return { error: `Paper ${i + 1}: provide both start and end times, or leave both blank.` }
      }
      let startsAt: string | null = null
      let endsAt: string | null = null
      if (hasStart && hasEnd) {
        try {
          startsAt = instituteDateTimeToIso(p.starts_at, timezone)
          endsAt = instituteDateTimeToIso(p.ends_at, timezone)
        } catch (err) {
          return {
            error: `Paper ${i + 1}: ${err instanceof Error ? err.message : "invalid date/time."}`,
          }
        }
        if (new Date(endsAt) <= new Date(startsAt)) {
          return { error: `Paper ${i + 1}: end time must be after start time.` }
        }
        const sDay = localDate(startsAt, timezone)
        const eDay = localDate(endsAt, timezone)
        if (sDay < state.startDate || sDay > state.endDate || eDay < state.startDate || eDay > state.endDate) {
          return {
            error: `Paper ${i + 1}: schedule must fall within ${state.startDate} – ${state.endDate} (${timezoneLabel}).`,
          }
        }
      }
      out.push({
        subject_id: p.subject_id !== NO_SUBJECT ? p.subject_id : null,
        title,
        max_marks: maxMarks,
        passing_marks: passingMarks,
        starts_at: startsAt,
        ends_at: endsAt,
        instructions: p.instructions.trim() || null,
        sort_order: i,
      })
    }
    return { papers: out }
  }

  function validateStep2(): string | null {
    if (isOnline) {
      if (!state.availabilityStart || !state.availabilityEnd) {
        return "Both availability start and end times are required for online examinations."
      }
      try {
        const s = instituteDateTimeToIso(state.availabilityStart, timezone)
        const e = instituteDateTimeToIso(state.availabilityEnd, timezone)
        if (new Date(e) <= new Date(s)) {
          return "Availability end time must be after start time."
        }
      } catch (err) {
        return err instanceof Error ? err.message : "Enter valid availability times."
      }
      if (state.durationMinutes.trim()) {
        const d = Number(state.durationMinutes)
        if (!Number.isInteger(d) || d < 1) {
          return "Duration must be a positive whole number of minutes."
        }
      }
      if (isPractice) {
        const a = Number(state.maxAttempts || "0")
        if (!Number.isInteger(a) || a < 0) {
          return "Attempt limit must be 0 (unlimited) or a positive whole number."
        }
      }
    }
    if (state.papers.length > 0) {
      const paperCheck = buildValidatedPapers()
      if (paperCheck.error) return paperCheck.error
    }
    if (!isPractice && state.rankingsEnabled && state.rankingScopes.length === 0) {
      return "Select at least one ranking scope when rankings are enabled."
    }
    return null
  }

  function goToStep(target: 1 | 2 | 3) {
    setStepError(null)
    if (target > 1) {
      const err = validateStep1()
      if (err) {
        setStep(1)
        setStepError(err)
        return
      }
    }
    if (target > 2) {
      const err = validateStep2()
      if (err) {
        setStep(2)
        setStepError(err)
        return
      }
    }
    setStep(target)
  }

  async function persistExam(andScheduleOffline: boolean) {
    if (!instituteId) {
      setStepError("Select an active institute first.")
      return
    }
    const err1 = validateStep1()
    if (err1) {
      setStep(1)
      setStepError(err1)
      return
    }
    const err2 = validateStep2()
    if (err2) {
      setStep(2)
      setStepError(err2)
      return
    }
    const paperCheck = buildValidatedPapers()
    if (paperCheck.error || !paperCheck.papers) {
      setStep(2)
      setStepError(paperCheck.error ?? "Review paper fields.")
      return
    }

    setStepError(null)
    setIsSubmitting(true)
    let savedExamId: string | null = draftIdParam
    const warnings: string[] = []

    try {
      // 1. Create or update draft exam metadata
      if (draftIdParam) {
        await updateExam(instituteId, draftIdParam, {
          name: state.name.trim(),
          description: state.description.trim() || null,
          exam_type: state.examType,
          start_date: state.startDate,
          end_date: state.endDate,
        })
      } else {
        const created = await createExam(instituteId, {
          name: state.name.trim(),
          description: state.description.trim() || null,
          exam_type: state.examType,
          start_date: state.startDate,
          end_date: state.endDate,
        })
        savedExamId = created.exam.id
      }

      if (!savedExamId) throw new Error("Failed to resolve saved examination ID.")

      // 2. Replace participating batches
      await replaceExamBatches(instituteId, savedExamId, state.batchIds)

      // 3. Replace papers
      await replaceExamPapers(instituteId, savedExamId, paperCheck.papers)

      // 4. Online configuration (BE-16)
      if (isOnline) {
        try {
          await configureOnlineExam(instituteId, savedExamId, {
            purpose: isPractice ? "practice" : "competitive",
            availability_starts_at: instituteDateTimeToIso(
              state.availabilityStart,
              timezone
            ),
            availability_ends_at: instituteDateTimeToIso(
              state.availabilityEnd,
              timezone
            ),
            duration_minutes: state.durationMinutes.trim()
              ? Number(state.durationMinutes)
              : null,
            max_attempts: isCompetitive ? 1 : Number(state.maxAttempts || "0"),
            shuffle_questions: state.shuffleQuestions,
            shuffle_options: state.shuffleOptions,
            result_visibility: state.resultVisibility,
            answer_visibility: state.answerVisibility,
          })
        } catch (configError) {
          warnings.push(
            `Draft saved, but online configuration failed: ${getExamErrorMessage(configError)}`
          )
        }
      }

      // 5. Ranking configuration (BE-18 — never for practice tests!)
      if (!isPractice && (state.rankingsEnabled || isEditingDraft)) {
        try {
          await configureExamRankings(instituteId, savedExamId, {
            enabled: state.rankingsEnabled,
            scopes: state.rankingsEnabled ? state.rankingScopes : [],
            visibility: state.rankingVisibility,
          })
        } catch (rankError) {
          if (state.rankingsEnabled) {
            warnings.push(
              `Draft saved, but ranking configuration failed: ${getExamErrorMessage(rankError)}`
            )
          }
        }
      }

      // 6. Schedule immediately for offline exams when requested
      if (andScheduleOffline && !isOnline) {
        await scheduleExam(instituteId, savedExamId)
      }

      await refreshExamQueries(queryClient, instituteId)
      setIsDirty(false)

      if (warnings.length > 0) {
        toast.warning(warnings[0])
      } else if (andScheduleOffline) {
        toast.success("Offline examination scheduled.")
      } else if (isOnline) {
        toast.success(
          "Draft saved. Link active questions to every paper before publishing."
        )
      } else {
        toast.success(isEditingDraft ? "Draft updated." : "Draft examination created.")
      }

      const nextTab = isOnline ? "?tab=questions" : ""
      router.push(`/exams/${savedExamId}${nextTab}`)
    } catch (error) {
      setStepError(getExamErrorMessage(error))
      if (savedExamId && !draftIdParam) {
        toast.error(
          "Draft was created, but a subsequent step failed. You can finish editing it from the examination page."
        )
        await refreshExamQueries(queryClient, instituteId)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const totalMarks = useMemo(
    () =>
      state.papers.reduce((sum, p) => {
        const val = Number(p.max_marks)
        return Number.isFinite(val) && val > 0 ? sum + val : sum
      }, 0),
    [state.papers]
  )

  const canScheduleNow =
    !isOnline &&
    state.batchIds.length > 0 &&
    state.papers.length > 0 &&
    state.papers.every((p) => Boolean(p.starts_at && p.ends_at))

  if (auth.isLoading || (sourceExamId && sourceQuery.isPending)) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (!capabilities.canMutate) {
    return (
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertDescription>
          {capabilities.mutationsBlockedReason ??
            "You do not have permission to create examinations."}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              if (
                isDirty &&
                !window.confirm("You have unsaved changes. Leave this page?")
              ) {
                return
              }
              router.push("/exams")
            }}
          >
            <ArrowLeftIcon />
            Examinations
          </Button>
          <Separator orientation="vertical" className="h-5" />
          <h1 className="text-lg font-semibold tracking-tight">
            {isEditingDraft
              ? "Edit examination draft"
              : duplicateIdParam
                ? "Duplicate examination as draft"
                : "New examination"}
          </h1>
        </div>
        <ExamKindBadge kind={state.kind} />
      </div>

      {/* Stepper */}
      <nav aria-label="Creation steps" className="grid grid-cols-3 gap-2">
        {STEPS.map((item) => {
          const active = step === item.id
          const done = step > item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => goToStep(item.id)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                active
                  ? "border-primary bg-muted/60 font-medium text-foreground"
                  : done
                    ? "border-border bg-card text-foreground hover:bg-muted/40"
                    : "border-border bg-card text-muted-foreground hover:bg-muted/40"
              )}
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full text-xs tabular-nums",
                  active
                    ? "bg-primary text-primary-foreground"
                    : done
                      ? "bg-emerald-600 text-white"
                      : "bg-muted text-muted-foreground"
                )}
              >
                {done ? <CheckCircle2Icon className="size-3.5" /> : item.id}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>

      {stepError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{stepError}</AlertDescription>
        </Alert>
      ) : null}

      {duplicateIdParam ? (
        <Alert>
          <InfoIcon />
          <AlertDescription>
            Pre-filled from an existing examination. Saving creates a{" "}
            <span className="font-medium">new draft</span> via standard API
            endpoints; linked questions and rewards are not copied automatically.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Step 1: Examination Details */}
      {step === 1 ? (
        <div className="space-y-6 rounded-xl border bg-card p-5">
          <div className="space-y-2">
            <p className="text-sm font-medium">Examination mode</p>
            <div className="grid gap-3 md:grid-cols-3">
              {EXAM_KINDS.map((kind) => {
                const selected = state.kind === kind
                return (
                  <button
                    key={kind}
                    type="button"
                    disabled={isEditingDraft}
                    onClick={() => handleKindChange(kind)}
                    className={cn(
                      "rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                      selected
                        ? "border-primary bg-muted/50 ring-1 ring-primary/30"
                        : "hover:bg-muted/30"
                    )}
                  >
                    <p className="text-sm font-medium">
                      {EXAM_KIND_LABELS[kind]}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {EXAM_KIND_DESCRIPTIONS[kind]}
                    </p>
                  </button>
                )
              })}
            </div>
            {isEditingDraft ? (
              <p className="text-xs text-muted-foreground">
                Examination mode is locked while editing an existing draft.
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="wiz-name">Examination name</FieldLabel>
              <Input
                id="wiz-name"
                maxLength={EXAM_NAME_MAX_LENGTH}
                placeholder="e.g. Midterm Assessment 1"
                value={state.name}
                onChange={(event) => updateState({ name: event.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="wiz-category">Category</FieldLabel>
              <Select
                value={state.examType}
                onValueChange={(value) => {
                  if (value) updateState({ examType: value as ExamType })
                }}
              >
                <SelectTrigger id="wiz-category" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EXAM_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {EXAM_TYPE_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="wiz-start">Start date</FieldLabel>
              <Input
                id="wiz-start"
                type="date"
                value={state.startDate}
                onChange={(event) =>
                  updateState({ startDate: event.target.value })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="wiz-end">End date</FieldLabel>
              <Input
                id="wiz-end"
                type="date"
                min={state.startDate || undefined}
                value={state.endDate}
                onChange={(event) => updateState({ endDate: event.target.value })}
              />
            </Field>
          </div>

          <Field>
            <FieldLabel htmlFor="wiz-desc">
              Description or instructions (optional)
            </FieldLabel>
            <Textarea
              id="wiz-desc"
              rows={3}
              maxLength={EXAM_DESCRIPTION_MAX_LENGTH}
              placeholder="Syllabus scope, rules, or instructions."
              value={state.description}
              onChange={(event) =>
                updateState({ description: event.target.value })
              }
            />
          </Field>

          <Separator />

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">Participating batches</p>
              <Badge variant="outline" className="tabular-nums">
                {state.batchIds.length} / {EXAM_BATCHES_MAX_COUNT} selected
              </Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {capabilities.canReadBranches ? (
                <Select
                  value={branchFilter}
                  onValueChange={(value) => setBranchFilter(value ?? "all")}
                >
                  <SelectTrigger aria-label="Filter batches by branch" className="w-full">
                    <SelectValue placeholder="All branches" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All branches</SelectItem>
                    {(branchesQuery.data?.data.branches ?? []).map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}

              {capabilities.canReadCourses ? (
                <Select
                  value={courseFilter}
                  onValueChange={(value) => setCourseFilter(value ?? "all")}
                >
                  <SelectTrigger aria-label="Filter batches by course" className="w-full">
                    <SelectValue placeholder="All courses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All courses</SelectItem>
                    {(coursesQuery.data?.data.courses ?? []).map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.name} ({course.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}

              <div className="relative">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search batches"
                  className="pl-9"
                  value={batchSearch}
                  onChange={(event) => setBatchSearch(event.target.value)}
                />
              </div>
            </div>

            {batchesQuery.isPending && capabilities.canReadBatches ? (
              <Skeleton className="h-28 w-full" />
            ) : filteredBatchOptions.length === 0 ? (
              <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                No eligible upcoming or active batches match the current filters.
              </p>
            ) : (
              <div className="grid max-h-60 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredBatchOptions.map((batch) => {
                  const checked = state.batchIds.includes(batch.id)
                  return (
                    <label
                      key={batch.id}
                      className="flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition-colors hover:bg-muted/40"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) =>
                          toggleBatch(batch.id, Boolean(value))
                        }
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {batch.name}{" "}
                          <span className="font-mono text-xs text-muted-foreground">
                            {batch.code}
                          </span>
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {batch.course.name} · {batch.branch.name}
                        </p>
                      </div>
                    </label>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Step 2: Configuration */}
      {step === 2 ? (
        <div className="space-y-6 rounded-xl border bg-card p-5">
          {isOnline ? (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-medium">
                  {isPractice
                    ? "Practice test availability & attempts"
                    : "Online examination availability & attempts"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Times use {timezoneLabel}.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="wiz-avail-start">
                    Availability starts
                  </FieldLabel>
                  <Input
                    id="wiz-avail-start"
                    type="datetime-local"
                    value={state.availabilityStart}
                    onChange={(event) =>
                      updateState({ availabilityStart: event.target.value })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="wiz-avail-end">
                    Availability ends
                  </FieldLabel>
                  <Input
                    id="wiz-avail-end"
                    type="datetime-local"
                    value={state.availabilityEnd}
                    onChange={(event) =>
                      updateState({ availabilityEnd: event.target.value })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="wiz-duration">
                    Duration in minutes (optional)
                  </FieldLabel>
                  <Input
                    id="wiz-duration"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="Untimed if blank"
                    value={state.durationMinutes}
                    onChange={(event) =>
                      updateState({ durationMinutes: event.target.value })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="wiz-attempts">
                    {isCompetitive
                      ? "Attempt limit (fixed to 1)"
                      : "Max attempts (0 = unlimited)"}
                  </FieldLabel>
                  <Input
                    id="wiz-attempts"
                    type="number"
                    min={isCompetitive ? "1" : "0"}
                    step="1"
                    disabled={isCompetitive}
                    value={isCompetitive ? "1" : state.maxAttempts}
                    onChange={(event) =>
                      updateState({ maxAttempts: event.target.value })
                    }
                  />
                </Field>
              </div>

              <Alert>
                <InfoIcon />
                <AlertDescription>
                  Question selection and positive/negative marking per question
                  are managed after saving the draft in the{" "}
                  <span className="font-medium">Questions</span> tab (FE-13
                  Question Builder boundary).
                </AlertDescription>
              </Alert>

              <Collapsible>
                <CollapsibleTrigger
                  render={
                    <Button type="button" variant="outline" size="sm">
                      Advanced shuffling &amp; visibility settings
                    </Button>
                  }
                />
                <CollapsibleContent className="mt-4 space-y-4 rounded-lg border bg-muted/20 p-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="wiz-res-vis">
                        Result visibility
                      </FieldLabel>
                      <Select
                        value={state.resultVisibility}
                        onValueChange={(value) => {
                          if (value) {
                            updateState({
                              resultVisibility: value as ResultVisibility,
                            })
                          }
                        }}
                      >
                        <SelectTrigger id="wiz-res-vis" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {RESULT_VISIBILITIES.map((option) => (
                            <SelectItem key={option} value={option}>
                              {RESULT_VISIBILITY_LABELS[option]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="wiz-ans-vis">
                        Answer visibility
                      </FieldLabel>
                      <Select
                        value={state.answerVisibility}
                        onValueChange={(value) => {
                          if (value) {
                            updateState({
                              answerVisibility: value as AnswerVisibility,
                            })
                          }
                        }}
                      >
                        <SelectTrigger id="wiz-ans-vis" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ANSWER_VISIBILITIES.map((option) => (
                            <SelectItem key={option} value={option}>
                              {ANSWER_VISIBILITY_LABELS[option]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                  <div className="flex flex-wrap gap-6">
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <Checkbox
                        checked={state.shuffleQuestions}
                        onCheckedChange={(checked) =>
                          updateState({ shuffleQuestions: Boolean(checked) })
                        }
                      />
                      Shuffle questions
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <Checkbox
                        checked={state.shuffleOptions}
                        onCheckedChange={(checked) =>
                          updateState({ shuffleOptions: Boolean(checked) })
                        }
                      />
                      Shuffle options
                    </label>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              <Separator />
            </div>
          ) : null}

          {/* Subject Papers */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-medium">Subject papers</h2>
                <p className="text-xs text-muted-foreground">
                  {isOnline
                    ? "Define each paper's subject and marks. Start/end timestamps must lie within the exam period before online publishing."
                    : `Schedule each paper within ${state.startDate} – ${state.endDate} (${timezoneLabel}).`}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={state.papers.length >= EXAM_PAPERS_MAX_COUNT}
                onClick={addPaper}
              >
                <PlusIcon />
                Add paper
              </Button>
            </div>

            {state.papers.map((paper, index) => (
              <div
                key={paper.key}
                className="space-y-3 rounded-lg border bg-muted/10 p-4"
              >
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="tabular-nums">
                    Paper {index + 1}
                  </Badge>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    disabled={state.papers.length === 1}
                    aria-label={`Remove paper ${index + 1}`}
                    onClick={() => removePaper(paper.key)}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor={`wp-title-${paper.key}`}>
                      Title
                    </FieldLabel>
                    <Input
                      id={`wp-title-${paper.key}`}
                      maxLength={EXAM_PAPER_TITLE_MAX_LENGTH}
                      placeholder="e.g. Physics Paper 1"
                      value={paper.title}
                      onChange={(event) =>
                        updatePaper(paper.key, { title: event.target.value })
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`wp-sub-${paper.key}`}>
                      Subject (optional)
                    </FieldLabel>
                    <Select
                      value={paper.subject_id}
                      onValueChange={(value) => {
                        if (value) updatePaper(paper.key, { subject_id: value })
                      }}
                    >
                      <SelectTrigger id={`wp-sub-${paper.key}`} className="w-full">
                        <SelectValue placeholder="General" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_SUBJECT}>
                          No linked subject (General)
                        </SelectItem>
                        {selectableSubjects.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name} ({s.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`wp-max-${paper.key}`}>
                      Max marks
                    </FieldLabel>
                    <Input
                      id={`wp-max-${paper.key}`}
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={paper.max_marks}
                      onChange={(event) =>
                        updatePaper(paper.key, { max_marks: event.target.value })
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`wp-pass-${paper.key}`}>
                      Passing marks (optional)
                    </FieldLabel>
                    <Input
                      id={`wp-pass-${paper.key}`}
                      type="number"
                      min="0"
                      step="0.01"
                      value={paper.passing_marks}
                      onChange={(event) =>
                        updatePaper(paper.key, {
                          passing_marks: event.target.value,
                        })
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`wp-start-${paper.key}`}>
                      Starts at ({timezoneLabel})
                    </FieldLabel>
                    <Input
                      id={`wp-start-${paper.key}`}
                      type="datetime-local"
                      value={paper.starts_at}
                      onChange={(event) =>
                        updatePaper(paper.key, { starts_at: event.target.value })
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`wp-end-${paper.key}`}>
                      Ends at ({timezoneLabel})
                    </FieldLabel>
                    <Input
                      id={`wp-end-${paper.key}`}
                      type="datetime-local"
                      value={paper.ends_at}
                      onChange={(event) =>
                        updatePaper(paper.key, { ends_at: event.target.value })
                      }
                    />
                  </Field>
                </div>
                <Field>
                  <FieldLabel htmlFor={`wp-inst-${paper.key}`}>
                    Instructions (optional)
                  </FieldLabel>
                  <Textarea
                    id={`wp-inst-${paper.key}`}
                    rows={2}
                    maxLength={EXAM_PAPER_INSTRUCTIONS_MAX_LENGTH}
                    value={paper.instructions}
                    onChange={(event) =>
                      updatePaper(paper.key, {
                        instructions: event.target.value,
                      })
                    }
                  />
                </Field>
              </div>
            ))}
          </div>

          {/* Ranking config — strictly hidden for practice tests */}
          {!isPractice ? (
            <>
              <Separator />
              <Collapsible defaultOpen={state.rankingsEnabled}>
                <CollapsibleTrigger
                  render={
                    <Button type="button" variant="outline" size="sm">
                      Optional ranking configuration
                    </Button>
                  }
                />
                <CollapsibleContent className="mt-4 space-y-4 rounded-lg border bg-muted/20 p-4">
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                    <Checkbox
                      checked={state.rankingsEnabled}
                      onCheckedChange={(checked) => {
                        const next = Boolean(checked)
                        updateState({
                          rankingsEnabled: next,
                          rankingScopes: next ? state.rankingScopes : [],
                        })
                      }}
                    />
                    Enable rankings for this examination
                  </label>
                  {state.rankingsEnabled ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">
                          Scopes
                        </p>
                        <div className="flex flex-wrap gap-4">
                          {RANKING_SCOPES.map((scope) => (
                            <label
                              key={scope}
                              className="flex cursor-pointer items-center gap-2 text-sm"
                            >
                              <Checkbox
                                checked={state.rankingScopes.includes(scope)}
                                onCheckedChange={(checked) => {
                                  const next = Boolean(checked)
                                  updateState({
                                    rankingScopes: next
                                      ? [...state.rankingScopes, scope]
                                      : state.rankingScopes.filter(
                                          (s) => s !== scope
                                        ),
                                  })
                                }}
                              />
                              {RANKING_SCOPE_LABELS[scope]}
                            </label>
                          ))}
                        </div>
                      </div>
                      <Field>
                        <FieldLabel htmlFor="wiz-rank-vis">
                          Student visibility
                        </FieldLabel>
                        <Select
                          value={state.rankingVisibility}
                          onValueChange={(value) => {
                            if (value) {
                              updateState({
                                rankingVisibility: value as RankingVisibility,
                              })
                            }
                          }}
                        >
                          <SelectTrigger id="wiz-rank-vis" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {RANKING_VISIBILITIES.map((option) => (
                              <SelectItem key={option} value={option}>
                                {RANKING_VISIBILITY_LABELS[option]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                    </div>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    Rank-based rewards can be added on the examination details
                    page once rankings are enabled.
                  </p>
                </CollapsibleContent>
              </Collapsible>
            </>
          ) : null}
        </div>
      ) : null}

      {/* Step 3: Review & Publication */}
      {step === 3 ? (
        <div className="space-y-5 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">{state.name}</h2>
              <p className="text-sm text-muted-foreground">
                {EXAM_KIND_LABELS[state.kind]} · {EXAM_TYPE_LABELS[state.examType]}{" "}
                · {formatExamDateRange(state.startDate, state.endDate)}
              </p>
            </div>
            <ExamKindBadge kind={state.kind} />
          </div>

          <div className="grid gap-4 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Batches</p>
              <p className="mt-0.5 text-sm font-medium tabular-nums">
                {state.batchIds.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Papers</p>
              <p className="mt-0.5 text-sm font-medium tabular-nums">
                {state.papers.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total paper marks</p>
              <p className="mt-0.5 text-sm font-medium tabular-nums">
                {formatMarks(totalMarks)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Mode</p>
              <p className="mt-0.5 text-sm font-medium">
                {isOnline
                  ? `${formatDuration(state.durationMinutes ? Number(state.durationMinutes) : null)} · ${formatAttempts(Number(state.maxAttempts || 0), isCompetitive)}`
                  : "Scheduled papers"}
              </p>
            </div>
          </div>

          {isOnline ? (
            <div className="grid gap-4 rounded-lg border p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Availability</p>
                <p className="mt-0.5 tabular-nums">
                  {state.availabilityStart.replace("T", " ")} →{" "}
                  {state.availabilityEnd.replace("T", " ")} ({timezoneLabel})
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Visibility</p>
                <p className="mt-0.5">
                  Results: {RESULT_VISIBILITY_LABELS[state.resultVisibility]} ·
                  Answers: {ANSWER_VISIBILITY_LABELS[state.answerVisibility]}
                </p>
              </div>
            </div>
          ) : null}

          {!isPractice ? (
            <div className="rounded-lg border p-4 text-sm">
              <p className="text-xs text-muted-foreground">Rankings</p>
              <p className="mt-0.5">
                {state.rankingsEnabled
                  ? `Enabled (${state.rankingScopes.map((s) => RANKING_SCOPE_LABELS[s]).join(", ")}) · ${RANKING_VISIBILITY_LABELS[state.rankingVisibility]}`
                  : "Disabled"}
              </p>
            </div>
          ) : null}

          {isOnline ? (
            <Alert>
              <InfoIcon />
              <AlertDescription>
                This {isPractice ? "practice test" : "online examination"} will be
                saved as a <span className="font-medium">draft</span>. Online
                publication requires at least one linked active question per paper
                (managed in FE-13 Question Builder) and cannot be bypassed.
              </AlertDescription>
            </Alert>
          ) : !canScheduleNow ? (
            <Alert>
              <CircleAlertIcon />
              <AlertDescription>
                To schedule immediately, add at least one participating batch and
                give every paper a start and end time. You can still save as a
                draft now.
              </AlertDescription>
            </Alert>
          ) : null}
        </div>
      ) : null}

      {/* Wizard Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {step > 1 ? (
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => goToStep((step - 1) as 1 | 2 | 3)}
            >
              <ArrowLeftIcon />
              Back
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              render={<Link href="/exams" />}
            >
              Cancel
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {step < 3 ? (
            <Button
              type="button"
              onClick={() => goToStep((step + 1) as 1 | 2 | 3)}
            >
              Next
              <ArrowRightIcon />
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant={canScheduleNow ? "outline" : "default"}
                disabled={isSubmitting}
                onClick={() => persistExam(false)}
              >
                {isSubmitting ? <Loader2Icon className="animate-spin" /> : null}
                Save draft
              </Button>
              {!isOnline ? (
                <Button
                  type="button"
                  disabled={!canScheduleNow || isSubmitting}
                  onClick={() => persistExam(true)}
                >
                  {isSubmitting ? (
                    <Loader2Icon className="animate-spin" />
                  ) : null}
                  Save &amp; schedule
                </Button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
