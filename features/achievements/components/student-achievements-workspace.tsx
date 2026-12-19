"use client"

import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AwardIcon, BookOpenIcon, CircleAlertIcon, EyeIcon, EyeOffIcon, FileCheck2Icon, HistoryIcon, LockKeyholeIcon, SearchIcon, ShieldCheckIcon, StarIcon, TrophyIcon } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useBranchesList } from "@/features/branches/hooks/use-branches"
import { useBatchesList } from "@/features/batches/hooks/use-batches"
import { useCoursesList } from "@/features/courses/hooks/use-courses"
import { useAuthorization, useInstitute, useInstituteEntitlements } from "@/features/institutes"
import { useStudentDocuments } from "@/features/students/hooks/use-students"
import { listExams } from "@/features/examinations/api"
import { useQuery as useReactQuery } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { achievementKeys } from "../keys"
import { approveAchievement, getAchievement, getPublicAchievements, listAchievements, listStudentAchievements, publishAchievement, recordGuardianConsent, setAchievementFeatured, unpublishAchievement, withdrawGuardianConsent } from "../api"
import { publicAchievementFields, type Achievement, type AchievementFilters, type PublicAchievement } from "../schema"

const scopeNames = { batch: "Batch", branch: "Branch", institute: "Institute" } as const
const statusNames = { verified: "Needs approval", approved: "Approved", published: "Published", unpublished: "Unpublished", invalidated: "Invalidated" } as const
const fieldNames: Record<string, string> = { name: "Student name", exam: "Examination", rank: "Rank", marks: "Marks", percentage: "Percentage", achievement_date: "Achievement date", course: "Course", batch: "Batch", reward: "Reward", headline: "Headline" }
const errorText = (error: unknown) => error instanceof Error ? error.message : "The request could not be completed."
const fullName = (row: { first_name: string; last_name: string | null }) => `${row.first_name} ${row.last_name ?? ""}`.trim()
const dateText = (value?: string | null) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)) : "—"
const marksText = (entry: { obtained_marks: number; maximum_marks: number }) => `${entry.obtained_marks} / ${entry.maximum_marks}`

function ChoiceFilter({ title, options, value, onChange, disabled = false }: { title: string; options: Array<{ id: string; label: string }>; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  if (options.length < 6) return <fieldset className="grid min-w-0 content-start gap-1"><legend className="text-xs font-medium text-muted-foreground">{title}</legend><div className="flex flex-wrap items-center gap-1">{options.map((option) => <button key={option.id} type="button" aria-pressed={value === option.id} disabled={disabled} className={`inline-flex h-8 max-w-44 shrink-0 items-center justify-center truncate rounded-md border px-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-60 ${value === option.id ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted"}`} title={option.label} onClick={() => onChange(option.id)}>{option.label}</button>)}</div></fieldset>
  return <label className="grid min-w-36 content-start gap-1 text-xs font-medium text-muted-foreground">{title}<Select value={value} onValueChange={(next) => onChange(next ?? "all")}><SelectTrigger className="h-9" disabled={disabled}><SelectValue/></SelectTrigger><SelectContent>{options.map((option) => <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>)}</SelectContent></Select></label>
}

function StatusBadge({ status }: { status: Achievement["status"] }) {
  const variant = status === "published" ? "default" : status === "invalidated" ? "destructive" : status === "approved" ? "secondary" : "outline"
  return <Badge variant={variant}>{statusNames[status]}</Badge>
}

function PublicAchievementCard({ item }: { item: PublicAchievement }) {
  const get = (key: string) => typeof item[key] === "string" || typeof item[key] === "number" ? String(item[key]) : ""
  const rank = get("rank")
  const marks = get("obtained_marks") && get("maximum_marks") ? `${get("obtained_marks")} / ${get("maximum_marks")}` : ""
  return <article className="rounded-lg border p-4"><div className="flex items-start justify-between gap-2"><div className="grid size-9 shrink-0 place-items-center rounded-md bg-muted"><TrophyIcon className="size-4 text-amber-600"/></div>{item.is_featured === true ? <Badge variant="secondary">Featured</Badge> : null}</div>{get("headline") ? <p className="mt-3 text-sm font-medium">{get("headline")}</p> : null}<h3 className="mt-2 font-semibold">{get("student_name") || "Student name not shared"}</h3><p className="mt-1 text-sm text-muted-foreground">{rank ? `${rank}${rank === "1" ? "st" : rank === "2" ? "nd" : rank === "3" ? "rd" : "th"}` : "Rank"} place · {get("exam_name") || "Examination"}</p>{marks ? <p className="mt-2 text-sm tabular-nums">{marks}{get("percentage") ? ` · ${get("percentage")}%` : ""}</p> : get("percentage") ? <p className="mt-2 text-sm tabular-nums">{get("percentage")}%</p> : null}<p className="mt-2 text-xs text-muted-foreground">{[get("course_name"), get("batch_name"), get("achievement_date") && dateText(get("achievement_date")), get("reward_description")].filter(Boolean).join(" · ")}</p></article>
}

export function StudentAchievementsWorkspace() {
  const router = useRouter()
  const { instituteId } = useInstitute()
  const { activeInstitute } = useInstitute()
  const { hasPermission, isReady } = useAuthorization()
  const entitlements = useInstituteEntitlements()
  const academicEnabled = entitlements.isFeatureEnabled("academic.enabled")
  const canRead = isReady && entitlements.hasResolved && academicEnabled && hasPermission("academic.achievements.read")
  const canManage = isReady && academicEnabled && hasPermission("academic.achievements.manage")
  const canPublish = isReady && academicEnabled && hasPermission("academic.achievements.publish")
  const client = useQueryClient()
  const [tab, setTab] = useState<"all" | "top" | "history" | "showcase">("all")
  const [search, setSearch] = useState("")
  const [examId, setExamId] = useState("all")
  const [branchId, setBranchId] = useState("all")
  const [courseId, setCourseId] = useState("all")
  const [batchId, setBatchId] = useState("all")
  const [scopeType, setScopeType] = useState("all")
  const [status, setStatus] = useState("all")
  const [offset, setOffset] = useState(0)
  const [showcaseOffset, setShowcaseOffset] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const canReadExams = isReady && (hasPermission("academic.exams.read") || hasPermission("academic.exams.manage"))
  const examsQuery = useReactQuery({ queryKey: ["achievement-exams", instituteId], queryFn: ({ signal }) => listExams(instituteId!, { limit: 100, offset: 0 }, signal), enabled: Boolean(instituteId && canRead && canReadExams), staleTime: 60_000 })
  const branchesQuery = useBranchesList({ limit: 100 }, { enabled: canRead })
  const batchesQuery = useBatchesList({ limit: 100, ...(branchId !== "all" ? { branch_id: branchId } : {}), ...(courseId !== "all" ? { course_id: courseId } : {}) }, { enabled: canRead })
  const coursesQuery = useCoursesList({ limit: 100, ...(branchId !== "all" ? { branch_id: branchId } : {}) }, { enabled: canRead })
  const exams = useMemo(() => examsQuery.data?.data.exams ?? [], [examsQuery.data?.data.exams])
  const branches = useMemo(() => branchesQuery.data?.data.branches ?? [], [branchesQuery.data?.data.branches])
  const batches = useMemo(() => batchesQuery.data?.data.batches ?? [], [batchesQuery.data?.data.batches])
  const courses = useMemo(() => coursesQuery.data?.data.courses ?? [], [coursesQuery.data?.data.courses])
  const branchNames = useMemo(() => new Map(branches.map((row) => [row.id, row.name])), [branches])
  const batchNames = useMemo(() => new Map(batches.map((row) => [row.id, row.name])), [batches])
  const courseNames = useMemo(() => new Map(courses.map((row) => [row.id, row.name])), [courses])

  const queryFilters: AchievementFilters = {
    limit: 20, offset,
    ...(examId !== "all" ? { exam_id: examId } : {}),
    ...(branchId !== "all" ? { branch_id: branchId } : {}),
    ...(courseId !== "all" ? { course_id: courseId } : {}),
    ...(batchId !== "all" ? { batch_id: batchId } : {}),
    ...(scopeType !== "all" ? { scope_type: scopeType as "batch" | "branch" | "institute" } : {}),
    ...(status !== "all" ? { status: status as AchievementFilters["status"] } : {}),
    ...(tab === "top" ? { category: "exam_rank" as const } : {}),
    ...(tab === "showcase" ? { status: "published" as const } : {}),
  }
  const listQuery = useQuery({ queryKey: achievementKeys.list(instituteId, { ...queryFilters, tab }), queryFn: ({ signal }) => listAchievements(instituteId!, queryFilters, signal), enabled: Boolean(instituteId && canRead), placeholderData: (previous) => previous, staleTime: 20_000 })
  const publicIdentifier = activeInstitute?.slug || activeInstitute?.code || ""
  const publicQuery = useQuery({ queryKey: achievementKeys.public(publicIdentifier || null, true, showcaseOffset), queryFn: ({ signal }) => getPublicAchievements(publicIdentifier, { featured: true, limit: 12, offset: showcaseOffset }, signal), enabled: Boolean(publicIdentifier && (tab === "showcase" || selectedId)), staleTime: 15_000, retry: false })

  const achievements = listQuery.data?.data.achievements ?? []
  const filtered = achievements.filter((row) => !search.trim() || `${fullName(row.students)} ${row.students.student_code} ${row.academic_exam_ranking_entries.academic_exam_rankings.academic_exams.name}`.toLowerCase().includes(search.trim().toLowerCase()))
  const total = listQuery.data?.pagination.total ?? 0
  const examOptions = [{ id: "all", label: "All examinations" }, ...exams.map((row) => ({ id: row.id, label: row.name }))]
  const branchOptions = [{ id: "all", label: "All branches" }, ...branches.map((row) => ({ id: row.id, label: row.name }))]
  const courseOptions = [{ id: "all", label: "All courses" }, ...courses.map((row) => ({ id: row.id, label: row.name }))]
  const batchOptions = [{ id: "all", label: "All batches" }, ...batches.map((row) => ({ id: row.id, label: row.name }))]
  const scopeOptions = [{ id: "all", label: "All scopes" }, ...Object.entries(scopeNames).map(([id, label]) => ({ id, label }))]
  const statusOptions = [{ id: "all", label: "All statuses" }, ...Object.entries(statusNames).map(([id, label]) => ({ id, label }))]
  const invalidateAchievements = async () => {
    await client.invalidateQueries({ queryKey: achievementKeys.all })
    await client.invalidateQueries({ queryKey: ["public-achievements"] })
  }

  if (!isReady || (!entitlements.hasResolved && !entitlements.isError)) return <div className="space-y-3"><Skeleton className="h-10 w-64"/><Skeleton className="h-12 w-full"/><Skeleton className="h-72 w-full"/></div>
  if (entitlements.isError) return <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Academic access could not be checked</AlertTitle><AlertDescription>{errorText(entitlements.error)} <Button size="sm" variant="outline" className="ml-2" onClick={() => void entitlements.refetch()}>Try again</Button></AlertDescription></Alert>
  if (!academicEnabled) return <Alert><LockKeyholeIcon/><AlertTitle>Academic achievements are unavailable</AlertTitle><AlertDescription>This institute’s subscription does not include the academic module.</AlertDescription></Alert>
  if (!canRead) return <Alert><LockKeyholeIcon/><AlertTitle>Achievement records are restricted</AlertTitle><AlertDescription>Your role needs achievement read permission to open this workspace.</AlertDescription></Alert>

  const loading = listQuery.isPending
  const topRows = filtered.filter((row) => row.category === "exam_rank" && row.academic_exam_ranking_entries.rank <= 3)
  const countByRank = (rank: number) => topRows.filter((row) => row.academic_exam_ranking_entries.rank === rank)
  const tabItems = [{ id: "all", label: "All Achievements", icon: AwardIcon }, { id: "top", label: "Top Performers", icon: TrophyIcon }, { id: "history", label: "Achievement History", icon: HistoryIcon }, { id: "showcase", label: "Topper Showcase", icon: StarIcon }] as const

  return <div className="space-y-4">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs text-muted-foreground">Academics / Examinations</p><h1 className="text-2xl font-semibold tracking-tight">Academic Achievements</h1></div><Button variant="outline" onClick={() => router.push("/examinations")}><BookOpenIcon/>Examinations</Button></header>
    <nav aria-label="Achievement views" className="flex gap-1 overflow-x-auto border-b">{tabItems.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setOffset(0) }} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium ${tab === id ? "border-brand text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}><Icon className="size-4"/>{label}</button>)}</nav>
    <div className="grid gap-2 rounded-lg border bg-card p-3 sm:grid-cols-2 xl:grid-cols-6">
      <div className="relative min-w-40"><SearchIcon className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input aria-label="Search achievements" className="pl-9" placeholder="Search this page…" value={search} onChange={(event) => setSearch(event.target.value)}/><p className="mt-1 text-[11px] text-muted-foreground">Searches the current page only.</p></div>
      <ChoiceFilter title="Examination" options={canReadExams ? examOptions : [{ id: "all", label: "Examination filter unavailable" }]} value={examId} onChange={(value) => { setExamId(value); setOffset(0) }} disabled={!canReadExams}/>
      <ChoiceFilter title="Branch" options={branchOptions} value={branchId} onChange={(value) => { setBranchId(value); setCourseId("all"); setBatchId("all"); setOffset(0) }}/>
      <ChoiceFilter title="Course" options={courseOptions} value={courseId} onChange={(value) => { setCourseId(value); setOffset(0) }}/>
      <ChoiceFilter title="Batch" options={batchOptions} value={batchId} onChange={(value) => { setBatchId(value); setOffset(0) }}/>
      <div className="flex flex-wrap gap-2"><ChoiceFilter title="Ranking scope" options={scopeOptions} value={scopeType} onChange={(value) => { setScopeType(value); setOffset(0) }}/><ChoiceFilter title="Status" options={statusOptions} value={status} onChange={(value) => { setStatus(value); setOffset(0) }}/></div>
    </div>
    {[examsQuery, branchesQuery, batchesQuery, coursesQuery].some((query) => query.isError) ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Some filter details are unavailable</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-2"><span>Achievement records can still load, but a filter or display name could not be fetched.</span><Button size="sm" variant="outline" onClick={() => { void examsQuery.refetch(); void branchesQuery.refetch(); void batchesQuery.refetch(); void coursesQuery.refetch() }}>Retry filter details</Button></AlertDescription></Alert> : null}

    {tab === "top" ? <div className="grid gap-2 sm:grid-cols-3">{[1, 2, 3].map((rank) => <section key={rank} className="rounded-lg border p-3"><h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><TrophyIcon className={`size-4 ${rank === 1 ? "text-amber-600" : "text-muted-foreground"}`}/>{rank === 1 ? "1st place" : rank === 2 ? "2nd place" : "3rd place"}</h2>{loading ? <Skeleton className="h-14"/> : countByRank(rank).length ? <div className="space-y-2">{countByRank(rank).map((row) => <button key={row.id} type="button" className="flex w-full items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => setSelectedId(row.id)}><span className="truncate font-medium">{fullName(row.students)}</span><span className="shrink-0 tabular-nums text-muted-foreground">{row.academic_exam_ranking_entries.percentage}%</span></button>)}</div> : <p className="text-sm text-muted-foreground">No rank {rank} achievement on this page.</p>}</section>)}</div> : null}

    {tab === "showcase" ? <section className="space-y-3 rounded-lg border p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold">Public topper preview</h2><p className="mt-1 text-sm text-muted-foreground">This preview comes from the public, consent-filtered endpoint.</p></div><Badge variant="outline"><EyeIcon/>Public view</Badge></div><Alert><CircleAlertIcon/><AlertDescription>Student photos cannot be published until protected public photo delivery is supported. The preview only shows fields approved by the backend.</AlertDescription></Alert>{publicQuery.isPending ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"><Skeleton className="h-40"/><Skeleton className="h-40"/></div> : publicQuery.isError ? <Alert variant="destructive"><AlertTitle>Public preview is unavailable</AlertTitle><AlertDescription>{errorText(publicQuery.error)}</AlertDescription></Alert> : publicQuery.data?.achievements.length ? <><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{publicQuery.data.achievements.map((item, index) => <PublicAchievementCard key={`${String(item.exam_name ?? "achievement")}-${String(item.rank ?? index)}-${index}`} item={item}/>)}</div><div className="flex items-center justify-between border-t pt-3 text-sm"><span>{publicQuery.data.total ? `${showcaseOffset + 1}–${Math.min(showcaseOffset + publicQuery.data.achievements.length, publicQuery.data.total)} of ${publicQuery.data.total} featured achievements` : "0 featured achievements"}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={showcaseOffset === 0 || publicQuery.isFetching} onClick={() => setShowcaseOffset((value) => Math.max(0, value - 12))}>Previous</Button><Button size="sm" variant="outline" disabled={showcaseOffset + 12 >= publicQuery.data.total || publicQuery.isFetching} onClick={() => setShowcaseOffset((value) => value + 12)}>Next</Button></div></div></> : <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No achievements are currently eligible for public display. Records appear here only after approval, active consent, publication, and current ranking/result checks.</p>}</section> : null}

    {listQuery.isError ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Achievements could not be loaded</AlertTitle><AlertDescription>{errorText(listQuery.error)} <Button size="sm" variant="outline" className="ml-2" onClick={() => void listQuery.refetch()}>Try again</Button></AlertDescription></Alert> : null}
    {tab !== "showcase" ? <section className="overflow-hidden rounded-lg border bg-card"><div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"><div><h2 className="font-semibold">{tab === "top" ? "Top-ranked achievements" : tab === "history" ? "Achievement history" : "Student achievements"}</h2><p className="text-xs text-muted-foreground">{tab === "top" ? "Ranks come directly from finalized examination snapshots; ties retain the same rank." : "Records are generated from finalized examination rankings and eligible awards."}</p></div><span className="text-xs text-muted-foreground">{numberText(total)} records</span></div>{loading ? <div className="space-y-2 p-4"><Skeleton className="h-8 w-full"/><Skeleton className="h-8 w-full"/><Skeleton className="h-8 w-full"/></div> : !listQuery.isError && !filtered.length ? <div className="p-8 text-center"><div className="mx-auto mb-3 grid size-10 place-items-center rounded-md bg-muted"><AwardIcon className="size-5 text-muted-foreground"/></div><h3 className="font-medium">{search ? "No achievements match this search" : "No achievements found"}</h3><p className="mt-1 text-sm text-muted-foreground">{search ? "Search only covers the records on this page. Clear it or move to another page." : "Generate achievements after examination rankings have been finalized."}</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="p-3 text-left">Student</th><th className="p-3 text-left">Achievement / exam</th><th className="p-3 text-left">Course / batch</th><th className="p-3 text-left">Rank / scope</th><th className="p-3 text-right">Marks</th><th className="p-3 text-left">Date</th><th className="p-3 text-left">Approval</th><th className="p-3 text-left">Visibility</th><th className="p-3"/></tr></thead><tbody>{filtered.map((row) => <AchievementRow key={row.id} row={row} courseName={courseNames.get(row.academic_exam_ranking_entries.student_enrollments.course_id)} batchName={batchNames.get(row.academic_exam_ranking_entries.batch_id)} branchName={branchNames.get(row.academic_exam_ranking_entries.branch_id)} onOpen={() => setSelectedId(row.id)}/>)}</tbody></table></div>}{!loading && !listQuery.isError && total > 0 ? <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm"><span>Showing {Math.min(offset + 1, total)}–{Math.min(offset + (listQuery.data?.data.achievements.length ?? 0), total)} of {total}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={offset === 0 || listQuery.isFetching} onClick={() => setOffset((value) => Math.max(0, value - 20))}>Previous</Button><Button size="sm" variant="outline" disabled={offset + 20 >= total || listQuery.isFetching} onClick={() => setOffset((value) => value + 20)}>Next</Button></div></div> : null}</section> : null}

    <AchievementDetailSheet achievementId={selectedId} onOpenChange={(open) => { if (!open) setSelectedId(null) }} canRead={canRead} canManage={canManage} canPublish={canPublish} academicEnabled={academicEnabled} courseNames={courseNames} batchNames={batchNames} branchNames={branchNames} onChanged={invalidateAchievements}/>
  </div>
}

function numberText(value: number) { return new Intl.NumberFormat().format(value) }

function AchievementRow({ row, courseName, batchName, branchName, onOpen }: { row: Achievement; courseName?: string; batchName?: string; branchName?: string; onOpen: () => void }) {
  const entry = row.academic_exam_ranking_entries
  const exam = entry.academic_exam_rankings.academic_exams
  const scope = entry.academic_exam_rankings.scope_type
  return <tr className="border-t hover:bg-muted/20"><td className="p-3"><button type="button" className="flex items-center gap-2 text-left" onClick={onOpen}><span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">{row.students.first_name.slice(0, 1)}{row.students.last_name?.slice(0, 1) ?? ""}</span><span className="min-w-0"><span className="block truncate font-medium">{fullName(row.students)}</span><span className="text-xs text-muted-foreground">{row.students.student_code}</span></span></button></td><td className="p-3"><span className="font-medium">{row.category === "exam_rank" ? "Examination rank" : "Reward recognition"}</span><span className="block text-xs text-muted-foreground">{exam.name}</span></td><td className="p-3">{courseName ?? "Course details unavailable"}<span className="block text-xs text-muted-foreground">{batchName ?? "Batch details unavailable"}{branchName ? ` · ${branchName}` : ""}</span></td><td className="p-3"><span className="font-semibold">#{entry.rank}</span><span className="block text-xs text-muted-foreground">{scopeNames[scope]}</span></td><td className="p-3 text-right tabular-nums">{marksText(entry)}<span className="block text-xs text-muted-foreground">{entry.percentage}%</span></td><td className="p-3 text-xs">{dateText(entry.academic_exam_rankings.finalized_at)}</td><td className="p-3"><StatusBadge status={row.status}/></td><td className="p-3">{row.status === "published" ? <Badge variant="secondary">Public</Badge> : <span className="text-xs text-muted-foreground">Private</span>}</td><td className="p-3 text-right"><Button size="xs" variant="outline" onClick={onOpen}>Details</Button></td></tr>
}

function AchievementDetailSheet({ achievementId, onOpenChange, canRead, canManage, canPublish, academicEnabled, courseNames, batchNames, branchNames, onChanged }: { achievementId: string | null; onOpenChange: (open: boolean) => void; canRead: boolean; canManage: boolean; canPublish: boolean; academicEnabled: boolean; courseNames: Map<string, string>; batchNames: Map<string, string>; branchNames: Map<string, string>; onChanged: () => Promise<void> }) {
  const { instituteId } = useInstitute()
  const { hasPermission } = useAuthorization()
  const client = useQueryClient()
  const [consentOpen, setConsentOpen] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [guardianName, setGuardianName] = useState("")
  const [relationship, setRelationship] = useState("")
  const [documentId, setDocumentId] = useState("")
  const [consentFields, setConsentFields] = useState<string[]>(["name", "exam", "rank"])
  const [publishFields, setPublishFields] = useState<string[]>(["name", "exam", "rank"])
  const [headline, setHeadline] = useState("")
  const [featured, setFeatured] = useState(false)
  const [displayOrder, setDisplayOrder] = useState("0")
  const [publishStart, setPublishStart] = useState("")
  const [publishEnd, setPublishEnd] = useState("")
  const [withdrawReason, setWithdrawReason] = useState("")
  const canReadDocuments = hasPermission("student.documents.read") || hasPermission("student.documents.manage")
  const detailQuery = useQuery({ queryKey: achievementKeys.detail(instituteId, achievementId), queryFn: ({ signal }) => getAchievement(instituteId!, achievementId!, signal), enabled: Boolean(instituteId && achievementId && canRead), staleTime: 10_000 })
  const achievement = detailQuery.data
  const documentsQuery = useStudentDocuments(achievement?.student_id ?? null, Boolean(consentOpen && canManage && canReadDocuments))
  const documents = (documentsQuery.data ?? []).filter((document) => document.document_type === "achievement_public_consent" && document.verification_status === "verified")
  const consents = achievement?.student_achievement_consents ?? []
  const activeConsent = consents.find((consent) => consent.status === "active")
  const activePermittedFields = activeConsent?.permitted_fields ?? []
  const entry = achievement?.academic_exam_ranking_entries
  const exam = entry?.academic_exam_rankings.academic_exams
  const courseId = entry?.student_enrollments.course_id
  const batchId = entry?.batch_id
  const branchId = entry?.branch_id
  const refresh = async () => {
    await onChanged()
    await client.invalidateQueries({ queryKey: achievementKeys.detail(instituteId, achievementId) })
  }
  const approveMutation = useMutation({ mutationFn: () => approveAchievement(instituteId!, achievementId!), onSuccess: async () => { toast.success("Achievement approved."); await refresh() }, onError: (error) => toast.error(errorText(error)) })
  const guardianConsentMutation = useMutation({ mutationFn: () => recordGuardianConsent(instituteId!, achievementId!, { guardian_name: guardianName.trim(), relationship: relationship.trim(), document_id: documentId, fields: consentFields as typeof publicAchievementFields[number][] }), onSuccess: async () => { setConsentOpen(false); setGuardianName(""); setRelationship(""); setDocumentId(""); toast.success("Guardian consent recorded."); await refresh() }, onError: (error) => toast.error(errorText(error)) })
  const withdrawMutation = useMutation({ mutationFn: () => withdrawGuardianConsent(instituteId!, achievementId!, withdrawReason.trim()), onSuccess: async () => { setWithdrawOpen(false); setWithdrawReason(""); toast.success("Guardian consent withdrawn. Public visibility has been revoked."); await refresh() }, onError: (error) => toast.error(errorText(error)) })
  const publishMutation = useMutation({ mutationFn: () => publishAchievement(instituteId!, achievementId!, {
    fields: publishFields as Array<typeof publicAchievementFields[number] | "photo">,
    ...(publishFields.includes("headline") && headline.trim() ? { headline: headline.trim() } : {}),
    is_featured: featured,
    display_order: Number(displayOrder),
    ...(publishStart ? { publish_starts_at: new Date(publishStart).toISOString() } : {}),
    ...(publishEnd ? { publish_ends_at: new Date(publishEnd).toISOString() } : {}),
  }), onSuccess: async () => { setPublishOpen(false); toast.success("Achievement published."); await refresh() }, onError: (error) => toast.error(errorText(error)) })
  const unpublishMutation = useMutation({ mutationFn: () => unpublishAchievement(instituteId!, achievementId!), onSuccess: async () => { toast.success("Achievement removed from public display."); await refresh() }, onError: (error) => toast.error(errorText(error)) })

  const requiredPublicFieldsPresent = ["name", "exam", "rank"].every((field) => activePermittedFields.includes(field))
  const canApproveThis = canPublish && academicEnabled && achievement?.status === "verified"
  const canPublishThis = canPublish && academicEnabled && achievement?.status === "approved" && Boolean(activeConsent) && requiredPublicFieldsPresent
  const canRecordGuardianConsent = canManage && academicEnabled && canReadDocuments && !activeConsent
  const consentStatusText = !canManage ? "Consent details are restricted to achievement managers." : activeConsent ? `${activeConsent.consenting_party_type === "guardian" ? "Guardian" : "Student"} consent active · ${activeConsent.permitted_fields.map((field) => fieldNames[field] ?? field).join(", ")}` : "No active consent is recorded."
  const changeFields = (setter: (value: string[]) => void, values: string[], field: string) => setter(values.includes(field) ? values.filter((item) => item !== field) : [...values, field])
  const openPublish = () => {
    const permitted = activePermittedFields.filter((field) => publicAchievementFields.includes(field as typeof publicAchievementFields[number]))
    setPublishFields(["name", "exam", "rank", ...permitted.filter((field) => ["percentage", "achievement_date", "course", "batch", "reward"].includes(field))])
    setFeatured(Boolean(achievement?.is_featured))
    setDisplayOrder(String(achievement?.display_order ?? 0))
    setPublishOpen(true)
  }
  const mutationError = approveMutation.error ?? guardianConsentMutation.error ?? withdrawMutation.error ?? publishMutation.error ?? unpublishMutation.error

  return <Sheet open={Boolean(achievementId)} onOpenChange={onOpenChange}><SheetContent className="w-full overflow-y-auto sm:max-w-2xl"><SheetHeader><SheetTitle>Achievement details</SheetTitle><SheetDescription>Private achievement record, approval, consent, and public visibility.</SheetDescription></SheetHeader>
    {detailQuery.isPending ? <div className="space-y-3 p-4"><Skeleton className="h-20"/><Skeleton className="h-32"/><Skeleton className="h-32"/></div> : detailQuery.isError ? <div className="p-4"><Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Achievement details unavailable</AlertTitle><AlertDescription>{errorText(detailQuery.error)} <Button variant="outline" size="sm" className="ml-2" onClick={() => void detailQuery.refetch()}>Try again</Button></AlertDescription></Alert></div> : achievement && entry && exam ? <div className="space-y-4 p-4">
      {mutationError ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Could not update achievement</AlertTitle><AlertDescription>{errorText(mutationError)}</AlertDescription></Alert> : null}
      <section className="rounded-lg border p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-full bg-muted font-semibold">{achievement.students.first_name.slice(0, 1)}{achievement.students.last_name?.slice(0, 1) ?? ""}</span><div><h2 className="font-semibold">{fullName(achievement.students)}</h2><p className="text-xs text-muted-foreground">{achievement.students.student_code}</p></div></div><StatusBadge status={achievement.status}/></div><dl className="mt-4 grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2"><DetailValue label="Examination" value={exam.name}/><DetailValue label="Category" value={achievement.category === "exam_rank" ? "Examination rank" : "Reward recognition"}/><DetailValue label="Course" value={courseNames.get(courseId ?? "") ?? "Course details unavailable"}/><DetailValue label="Batch" value={batchNames.get(batchId ?? "") ?? "Batch details unavailable"}/><DetailValue label="Branch" value={branchNames.get(branchId ?? "") ?? "Branch details unavailable"}/><DetailValue label="Rank and scope" value={`#${entry.rank} · ${scopeNames[entry.academic_exam_rankings.scope_type]}`}/><DetailValue label="Obtained marks" value={`${marksText(entry)} (${entry.percentage}%)`}/><DetailValue label="Finalized" value={dateText(entry.academic_exam_rankings.finalized_at)}/><DetailValue label="Reward" value={achievement.reward_award_id ? "Associated reward recognition" : "No reward linked"}/></dl></section>
      <section className="space-y-2 rounded-lg border p-4"><h3 className="flex items-center gap-2 font-medium"><ShieldCheckIcon className="size-4"/>Approval</h3><p className="text-sm">{achievement.approved_at ? `Approved ${dateText(achievement.approved_at)}.` : achievement.status === "verified" ? "Verified by the backend; awaiting institute approval." : "This achievement has not been approved."}</p>{achievement.invalidated_at ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Achievement invalidated</AlertTitle><AlertDescription>{achievement.invalidation_reason || "The source ranking or result is no longer valid."} · {dateText(achievement.invalidated_at)}</AlertDescription></Alert> : null}{canApproveThis ? <Button size="sm" disabled={approveMutation.isPending} onClick={() => approveMutation.mutate()}>{approveMutation.isPending ? "Approving…" : "Approve achievement"}</Button> : null}{!canPublish && (achievement.status === "verified" || achievement.status === "approved") ? <p className="text-xs text-muted-foreground">Approval and publishing require the achievement publish permission.</p> : null}</section>
      <section className="space-y-2 rounded-lg border p-4"><h3 className="flex items-center gap-2 font-medium"><FileCheck2Icon className="size-4"/>Consent</h3><p className="text-sm">{consentStatusText}</p>{activeConsent ? <p className="text-xs text-muted-foreground">Recorded {dateText(activeConsent.granted_at)}{activeConsent.withdrawn_at ? ` · withdrawn ${dateText(activeConsent.withdrawn_at)}` : ""}</p> : null}<p className="text-xs text-muted-foreground">Institute approval does not grant consent. Adult student consent can only be recorded by the student through an authenticated student account.</p>{canRecordGuardianConsent ? <Button size="sm" variant="outline" onClick={() => setConsentOpen(true)}>Record guardian consent</Button> : canManage && !canReadDocuments && !activeConsent ? <p className="text-xs text-muted-foreground">Student document read permission is required to select verified consent evidence.</p> : null}{canManage && activeConsent?.consenting_party_type === "guardian" ? <Button size="sm" variant="outline" onClick={() => setWithdrawOpen(true)} disabled={withdrawMutation.isPending}>Withdraw guardian consent</Button> : null}</section>
      <section className="space-y-2 rounded-lg border p-4"><div className="flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-medium"><EyeIcon className="size-4"/>Public visibility</h3>{achievement.status === "published" ? <Badge variant="secondary">Published</Badge> : <Badge variant="outline">Private</Badge>}</div>{achievement.status === "published" ? <><dl className="grid gap-2 text-sm sm:grid-cols-2"><DetailValue label="Display order" value={String(achievement.display_order)}/><DetailValue label="Published" value={dateText(achievement.published_at)}/><DetailValue label="Starts" value={dateText(achievement.publish_starts_at)}/><DetailValue label="Ends" value={dateText(achievement.publish_ends_at)}/></dl><FeaturedControls key={achievement.id} achievement={achievement} canPublish={canPublish && academicEnabled} onChanged={refresh}/><Button size="sm" variant="outline" disabled={!canPublish || !academicEnabled || unpublishMutation.isPending} onClick={() => { if (window.confirm("Remove this achievement from the public showcase? The private achievement and reward remain.")) unpublishMutation.mutate() }}><EyeOffIcon/>Remove from showcase</Button></> : <><p className="text-sm text-muted-foreground">This achievement stays private until it is approved and the required student or guardian consent is active.</p>{achievement.status === "approved" && !requiredPublicFieldsPresent && canManage ? <Alert><CircleAlertIcon/><AlertDescription>The active consent does not include all required public fields: student name, examination, and rank.</AlertDescription></Alert> : null}{canPublishThis ? <Button size="sm" onClick={openPublish}>Publish to showcase</Button> : null}{achievement.status === "approved" && !activeConsent ? <p className="text-xs text-muted-foreground">No active consent is available. Do not publish this achievement.</p> : null}</>}</section>
      <section className="space-y-2 rounded-lg border p-4"><h3 className="flex items-center gap-2 font-medium"><HistoryIcon className="size-4"/>Achievement history</h3><div className="divide-y text-sm">{[["Verified", achievement.verified_at], ["Approved", achievement.approved_at], ["Published", achievement.published_at], ["Unpublished", achievement.unpublished_at], ["Invalidated", achievement.invalidated_at]].filter(([, at]) => Boolean(at)).map(([label, at]) => <div key={label} className="flex justify-between gap-3 py-2 first:pt-0 last:pb-0"><span>{label}</span><span className="text-muted-foreground">{dateText(String(at))}</span></div>)}</div><p className="text-xs text-muted-foreground">The achievement detail API does not expose the full event history or actor/reason for each status change.</p></section>
    </div> : null}

    <Dialog open={consentOpen} onOpenChange={setConsentOpen}><DialogContent><DialogHeader><DialogTitle>Record guardian consent</DialogTitle><DialogDescription>Choose an existing verified private consent document. The backend checks document availability and privacy before recording consent.</DialogDescription></DialogHeader>{documentsQuery.isPending ? <Skeleton className="h-20"/> : documentsQuery.isError ? <Alert variant="destructive"><AlertDescription>{errorText(documentsQuery.error)}</AlertDescription></Alert> : !documents.length ? <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No verified achievement public consent documents are available for this student.</p> : <div className="grid gap-3"><label className="grid gap-1 text-sm">Guardian name <span className="text-xs text-muted-foreground">Required</span><Input required maxLength={200} value={guardianName} onChange={(event) => setGuardianName(event.target.value)}/></label><label className="grid gap-1 text-sm">Relationship <span className="text-xs text-muted-foreground">Required</span><Input required maxLength={80} value={relationship} onChange={(event) => setRelationship(event.target.value)} placeholder="Parent or guardian"/></label><fieldset className="grid gap-1"><legend className="mb-1 text-sm font-medium">Verified consent evidence <span className="text-destructive">*</span></legend>{documents.length < 6 ? <div className="grid gap-1">{documents.map((document) => <button key={document.id} type="button" aria-pressed={documentId === document.id} onClick={() => setDocumentId(document.id)} className={`rounded-md border p-2 text-left text-sm ${documentId === document.id ? "border-primary bg-primary/5" : "hover:bg-muted"}`}>{document.name}<span className="ml-2 text-xs text-muted-foreground">Verified · {dateText(document.verified_at)}</span></button>)}</div> : <Select value={documentId} onValueChange={(value) => setDocumentId(value ?? "")}><SelectTrigger><SelectValue placeholder="Choose verified evidence"/></SelectTrigger><SelectContent>{documents.map((document) => <SelectItem key={document.id} value={document.id}>{document.name} · {dateText(document.verified_at)}</SelectItem>)}</SelectContent></Select>}</fieldset><fieldset className="grid gap-2"><legend className="text-sm font-medium">Fields consented for public display</legend><div className="grid gap-2 sm:grid-cols-2">{publicAchievementFields.map((field) => <label key={field} className="flex items-center gap-2 text-sm"><Checkbox checked={consentFields.includes(field)} onCheckedChange={() => changeFields(setConsentFields, consentFields, field)}/>{fieldNames[field]}</label>)}</div><p className="text-xs text-muted-foreground">Student name, examination, and rank must be included before publication.</p></fieldset></div>}<DialogFooter><Button variant="outline" onClick={() => setConsentOpen(false)}>Cancel</Button><Button disabled={!guardianName.trim() || !relationship.trim() || !documentId || !consentFields.length || documentsQuery.isPending || guardianConsentMutation.isPending} onClick={() => guardianConsentMutation.mutate()}>{guardianConsentMutation.isPending ? "Recording…" : "Record consent"}</Button></DialogFooter></DialogContent></Dialog>

    <Dialog open={publishOpen} onOpenChange={setPublishOpen}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Publish achievement</DialogTitle><DialogDescription>Only active-consent fields are available. The public response is allowlisted and the backend rechecks ranking, result, consent, and publication rules.</DialogDescription></DialogHeader><div className="grid gap-3"><fieldset className="grid gap-2"><legend className="text-sm font-medium">Public fields <span className="text-destructive">*</span></legend><div className="grid gap-2 sm:grid-cols-2">{publicAchievementFields.map((field) => { const allowed = activePermittedFields.includes(field); const required = ["name", "exam", "rank"].includes(field); return <label key={field} className="flex items-center gap-2 text-sm"><Checkbox checked={publishFields.includes(field)} disabled={!allowed || required} onCheckedChange={() => changeFields(setPublishFields, publishFields, field)}/>{fieldNames[field]}{required ? <span className="text-xs text-muted-foreground">Required</span> : null}</label> })}</div><p className="text-xs text-muted-foreground">Photo publishing is unavailable because no protected public photo route exists.</p></fieldset>{activePermittedFields.includes("headline") ? <label className="grid gap-1 text-sm">Headline (optional)<Input maxLength={200} value={headline} onChange={(event) => setHeadline(event.target.value)} placeholder="A short public message"/></label> : null}<label className="flex items-center gap-2 text-sm"><Checkbox checked={featured} onCheckedChange={(checked) => setFeatured(checked === true)}/>Feature in the Topper Showcase</label><label className="grid max-w-44 gap-1 text-sm">Display order<Input type="number" min="0" max="100000" step="1" value={displayOrder} onChange={(event) => setDisplayOrder(event.target.value)}/></label><div className="grid gap-2 sm:grid-cols-2"><label className="grid gap-1 text-sm">Display starts (optional)<Input type="datetime-local" value={publishStart} onChange={(event) => setPublishStart(event.target.value)}/></label><label className="grid gap-1 text-sm">Display ends (optional)<Input type="datetime-local" min={publishStart || undefined} value={publishEnd} onChange={(event) => setPublishEnd(event.target.value)}/></label></div></div><DialogFooter><Button variant="outline" onClick={() => setPublishOpen(false)}>Cancel</Button><Button disabled={publishFields.length < 3 || !["name", "exam", "rank"].every((field) => publishFields.includes(field)) || Number(displayOrder) < 0 || Number(displayOrder) > 100000 || !Number.isInteger(Number(displayOrder)) || (publishStart && publishEnd && publishEnd <= publishStart) || publishMutation.isPending} onClick={() => publishMutation.mutate()}>{publishMutation.isPending ? "Publishing…" : "Publish achievement"}</Button></DialogFooter></DialogContent></Dialog>

    <Dialog open={withdrawOpen} onOpenChange={setWithdrawOpen}><DialogContent><DialogHeader><DialogTitle>Withdraw guardian consent?</DialogTitle><DialogDescription>Withdrawal removes public visibility. It does not delete the private achievement or its reward history.</DialogDescription></DialogHeader><label className="grid gap-1 text-sm">Reason <span className="text-destructive">*</span><Input required maxLength={1000} value={withdrawReason} onChange={(event) => setWithdrawReason(event.target.value)}/></label><DialogFooter><Button variant="outline" onClick={() => setWithdrawOpen(false)}>Keep consent</Button><Button variant="destructive" disabled={!withdrawReason.trim() || withdrawMutation.isPending} onClick={() => withdrawMutation.mutate()}>{withdrawMutation.isPending ? "Withdrawing…" : "Withdraw consent"}</Button></DialogFooter></DialogContent></Dialog>
  </SheetContent></Sheet>
}

function DetailValue({ label, value }: { label: string; value: string }) { return <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 font-medium">{value}</dd></div> }

function FeaturedControls({ achievement, canPublish, onChanged }: { achievement: Achievement; canPublish: boolean; onChanged: () => Promise<void> }) {
  const { instituteId } = useInstitute()
  const [order, setOrder] = useState(String(achievement.display_order))
  const mutation = useMutation({ mutationFn: (isFeatured: boolean) => setAchievementFeatured(instituteId!, achievement.id, { is_featured: isFeatured, display_order: Number(order) }), onSuccess: async (_, isFeatured) => { toast.success(isFeatured ? "Featured order saved." : "Removed from featured toppers."); await onChanged() }, onError: (error) => toast.error(errorText(error)) })
  return <div className="flex flex-wrap items-end gap-2"><label className="grid w-28 gap-1 text-xs">Display order<Input aria-label="Display order" type="number" min="0" max="100000" value={order} onChange={(event) => setOrder(event.target.value)}/></label>{achievement.is_featured ? <Button size="sm" variant="outline" disabled={!canPublish || mutation.isPending} onClick={() => mutation.mutate(false)}><StarIcon/>Remove featured</Button> : <Button size="sm" variant="outline" disabled={!canPublish || mutation.isPending || !Number.isInteger(Number(order)) || Number(order) < 0 || Number(order) > 100000} onClick={() => mutation.mutate(true)}><StarIcon/>Feature topper</Button>}</div>
}

export function StudentAchievementsHistory({ studentId }: { studentId: string }) {
  const { instituteId } = useInstitute()
  const { isReady, hasPermission } = useAuthorization()
  const entitlements = useInstituteEntitlements()
  const academicEnabled = entitlements.isFeatureEnabled("academic.enabled")
  const canRead = isReady && entitlements.hasResolved && academicEnabled && hasPermission("academic.achievements.read")
  const [offset, setOffset] = useState(0)
  const query = useQuery({ queryKey: achievementKeys.student(instituteId, studentId, { limit: 20, offset }), queryFn: ({ signal }) => listStudentAchievements(instituteId!, studentId, { limit: 20, offset }, signal), enabled: Boolean(instituteId && canRead), placeholderData: (previous) => previous })
  if (!isReady || (!entitlements.hasResolved && !entitlements.isError)) return <div className="space-y-2"><Skeleton className="h-12"/><Skeleton className="h-12"/></div>
  if (entitlements.isError) return <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Academic access could not be checked</AlertTitle><AlertDescription>{errorText(entitlements.error)} <Button size="sm" variant="outline" className="ml-2" onClick={() => void entitlements.refetch()}>Try again</Button></AlertDescription></Alert>
  if (!academicEnabled) return <Alert><LockKeyholeIcon/><AlertTitle>Academic achievements are unavailable</AlertTitle><AlertDescription>This institute’s subscription does not include the academic module.</AlertDescription></Alert>
  if (!canRead) return <Alert><LockKeyholeIcon/><AlertTitle>Achievement history is restricted</AlertTitle><AlertDescription>Your role does not have achievement read permission.</AlertDescription></Alert>
  if (query.isPending) return <div className="space-y-2"><Skeleton className="h-12"/><Skeleton className="h-12"/></div>
  if (query.isError) return <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Achievement history could not be loaded</AlertTitle><AlertDescription>{errorText(query.error)} <Button size="sm" variant="outline" className="ml-2" onClick={() => void query.refetch()}>Try again</Button></AlertDescription></Alert>
  const rows = query.data.data.achievements
  return rows.length ? <div className="space-y-2"><div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[680px] text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="p-3 text-left">Examination</th><th className="p-3 text-left">Achievement</th><th className="p-3 text-left">Rank / scope</th><th className="p-3 text-left">Marks</th><th className="p-3 text-left">Date</th><th className="p-3 text-left">Status</th></tr></thead><tbody>{rows.map((row) => { const entry = row.academic_exam_ranking_entries; return <tr key={row.id} className="border-t"><td className="p-3 font-medium">{entry.academic_exam_rankings.academic_exams.name}</td><td className="p-3">{row.category === "exam_rank" ? "Examination rank" : "Reward recognition"}</td><td className="p-3">#{entry.rank} · {scopeNames[entry.academic_exam_rankings.scope_type]}</td><td className="p-3 tabular-nums">{marksText(entry)} ({entry.percentage}%)</td><td className="p-3">{dateText(entry.academic_exam_rankings.finalized_at)}</td><td className="p-3"><StatusBadge status={row.status}/></td></tr> })}</tbody></table></div><div className="flex items-center justify-between text-xs text-muted-foreground"><span>Showing {offset + 1}–{Math.min(offset + rows.length, query.data.pagination.total)} of {query.data.pagination.total}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={offset === 0 || query.isFetching} onClick={() => setOffset((value) => Math.max(0, value - 20))}>Previous</Button><Button size="sm" variant="outline" disabled={offset + 20 >= query.data.pagination.total || query.isFetching} onClick={() => setOffset((value) => value + 20)}>Next</Button></div></div></div> : <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No examination achievements have been generated for this student yet.</p>
}
