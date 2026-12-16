"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeftIcon, SearchIcon, UserRoundIcon } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuthorization, useInstituteEntitlements } from "@/features/institutes"
import { useStudentsList } from "@/features/students/hooks/use-students"

export function StudentFinanceSearchPage() {
  const { isReady, canAccess } = useAuthorization()
  const { hasResolved, isFeatureEnabled } = useInstituteEntitlements()
  const canRead = isReady && canAccess({ anyPermissions: ["student.fees.read", "student.fees.manage"] })
  const allowed = !hasResolved || isFeatureEnabled("fees.enabled")
  const [search, setSearch] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const query = useStudentsList({ search: appliedSearch || undefined, limit: 20, offset: 0 }, { enabled: canRead && allowed && Boolean(appliedSearch) })
  const students = query.data?.data.students ?? []

  if (!canRead || !allowed) return <SectionCard title="Student collections unavailable"><p className="py-10 text-center text-sm text-muted-foreground">You need fee read access and the active Fees entitlement.</p></SectionCard>

  return <div className="mx-auto max-w-5xl space-y-6">
    <Link href="/fees" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeftIcon className="size-4" />Back to Fees & Finance</Link>
    <PageHeader title="Find a student" description="Open a student’s complete fee account to review balances, batches, installments and payment history." />
    <SectionCard title="Search student" description="Use a name, phone number or student ID. Results are limited to records you can access.">
      <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(event) => { event.preventDefault(); setAppliedSearch(search.trim()) }}>
        <Input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, phone number or student ID" aria-label="Search students by name, phone number or student ID" />
        <Button type="submit" disabled={!search.trim() || query.isFetching}><SearchIcon />Search</Button>
      </form>
      {appliedSearch ? <div className="mt-5">
        {query.isPending ? <p className="rounded-lg border bg-muted/20 p-6 text-center text-sm text-muted-foreground">Searching student records…</p> : query.isError ? <Alert variant="destructive"><AlertTitle>Couldn&apos;t search students</AlertTitle><AlertDescription>{query.error instanceof Error ? query.error.message : "The student search failed."}</AlertDescription></Alert> : students.length ? <div className="divide-y rounded-lg border">{students.map((student) => <Link key={student.id} href={`/fees/collect/${student.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><div className="flex min-w-0 items-center gap-3"><div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand"><UserRoundIcon className="size-5" /></div><div className="min-w-0"><p className="truncate font-medium">{student.first_name} {student.last_name ?? ""}</p><p className="text-sm text-muted-foreground">{student.phone ?? student.email ?? "No contact number"}</p><p className="font-mono text-xs text-muted-foreground">{student.student_code}</p></div></div><Button tabIndex={-1} size="sm" variant="outline">Open account</Button></Link>)}</div> : <div className="rounded-lg border border-dashed p-8 text-center"><UserRoundIcon className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 font-medium">No matching students</p><p className="mt-1 text-sm text-muted-foreground">Check the spelling, phone number or student ID and search again.</p></div>}
      </div> : <p className="mt-5 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Search to open a student account.</p>}
    </SectionCard>
  </div>
}
