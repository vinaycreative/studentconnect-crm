"use client"

import { useState } from "react"
import Link from "next/link"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  BookOpenIcon,
  CheckIcon,
  GraduationCapIcon,
  InboxIcon,
  LayoutDashboardIcon,
  Loader2Icon,
  MoreHorizontalIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SparklesIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ThemeModeSwitcher } from "@/components/common/theme-mode-switcher"
import { DataTable, type Column } from "@/components/shared/data-table"
import { SectionCard } from "@/components/shared/section-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

type SampleEnrollment = {
  id: string
  student: string
  course: string
  batch: string
  feeDue: string
  status: string
}

const sampleRows: SampleEnrollment[] = [
  {
    id: "ENR-1042",
    student: "Aarav Sharma",
    course: "JEE Advanced Physics + Maths",
    batch: "Morning Alpha",
    feeDue: "₹0",
    status: "Paid",
  },
  {
    id: "ENR-1043",
    student: "Diya Nair",
    course: "NEET Biology Intensive",
    batch: "Evening Beta",
    feeDue: "₹12,500",
    status: "Partial",
  },
  {
    id: "ENR-1044",
    student: "Rohan Kulkarni",
    course: "Foundation Class 10",
    batch: "Weekend Foundation",
    feeDue: "₹18,000",
    status: "Overdue",
  },
  {
    id: "ENR-1045",
    student: "Meera Iyer",
    course: "CA Foundation Accounts",
    batch: "Morning Commerce",
    feeDue: "₹0",
    status: "Active",
  },
]

const sampleColumns: Column<SampleEnrollment>[] = [
  {
    key: "id",
    header: "ID",
    className: "font-mono text-xs text-muted-foreground",
    cell: (row) => row.id,
  },
  {
    key: "student",
    header: "Student",
    className: "font-medium",
    cell: (row) => row.student,
  },
  {
    key: "course",
    header: "Course / Program",
    cell: (row) => row.course,
  },
  {
    key: "batch",
    header: "Batch",
    className: "text-muted-foreground",
    cell: (row) => row.batch,
  },
  {
    key: "feeDue",
    header: "Balance",
    className: "text-right font-mono tabular-nums",
    cell: (row) => row.feeDue,
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => <StatusBadge status={row.status} />,
  },
]

const colorSwatches = [
  { name: "Background", token: "--background", className: "bg-background text-foreground border" },
  { name: "Card", token: "--card", className: "bg-card text-card-foreground border" },
  { name: "Primary", token: "--primary", className: "bg-primary text-primary-foreground" },
  { name: "Secondary", token: "--secondary", className: "bg-secondary text-secondary-foreground border" },
  { name: "Muted", token: "--muted", className: "bg-muted text-muted-foreground border" },
  { name: "Accent", token: "--accent", className: "bg-accent text-accent-foreground border" },
  { name: "Brand", token: "--brand", className: "bg-brand text-brand-foreground" },
  { name: "Sidebar", token: "--sidebar", className: "bg-sidebar text-sidebar-foreground border" },
  { name: "Destructive", token: "--destructive", className: "bg-destructive text-white" },
]

const chartSwatches = [
  { name: "Chart 1", className: "bg-chart-1" },
  { name: "Chart 2", className: "bg-chart-2" },
  { name: "Chart 3", className: "bg-chart-3" },
  { name: "Chart 4", className: "bg-chart-4" },
  { name: "Chart 5", className: "bg-chart-5" },
]

const spacingScale = [
  { name: "micro", value: "4px", widthClass: "w-1" },
  { name: "compact", value: "8px", widthClass: "w-2" },
  { name: "card (sm)", value: "12px", widthClass: "w-3" },
  { name: "card", value: "16px", widthClass: "w-4" },
  { name: "page", value: "24px", widthClass: "w-6" },
  { name: "section", value: "32px", widthClass: "w-8" },
]

const radiusScale = [
  { name: "sm", computed: "6px", className: "rounded-sm" },
  { name: "md", computed: "8px", className: "rounded-md" },
  { name: "lg", computed: "10px", className: "rounded-lg" },
  { name: "xl", computed: "14px", className: "rounded-xl" },
  { name: "full", computed: "9999px", className: "rounded-full" },
]

export function DesignSystemShowcase() {
  const [selectedBatch, setSelectedBatch] = useState<string>("all")
  const [sampleInput, setSampleInput] = useState("Bright Academy")

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon-sm"
              nativeButton={false}
              render={<Link href="/" aria-label="Back to root preview" />}
            >
              <ArrowLeftIcon />
            </Button>
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
                <GraduationCapIcon className="size-4" />
              </div>
              <div>
                <h1 className="text-sm font-semibold leading-tight">
                  StudentConnect Design System
                </h1>
                <p className="text-xs text-muted-foreground">
                  shadcn/ui base-nova · sidebar-08 inset · OKLCH tokens
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ThemeModeSwitcher />
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href="/dashboard" />}
            >
              CRM Workspace
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 md:px-8">
        {/* 1. Layout Reference (sidebar-08) */}
        <SectionCard
          title="Application Shell (sidebar-08 Inset)"
          description="Primary CRM shell: collapsible icon sidebar over the ambient canvas paired with a rounded inset header and scrollable workspace."
          action={<Badge variant="outline">sidebar-08</Badge>}
        >
          <div className="grid overflow-hidden rounded-xl border bg-sidebar p-2 md:grid-cols-[220px_1fr] md:gap-2">
            <div className="flex flex-col justify-between gap-3 rounded-lg p-2">
              <div className="space-y-2">
                <div className="flex items-center gap-2 rounded-lg border bg-background/70 px-2.5 py-2">
                  <div className="flex size-6 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
                    <GraduationCapIcon className="size-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">Bright Academy</p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      Institute Switcher
                    </p>
                  </div>
                </div>
                <div className="space-y-1 text-xs">
                  <p className="px-2 pt-1 text-[11px] font-medium text-muted-foreground">
                    Main menu
                  </p>
                  <div className="flex items-center gap-2 rounded-md bg-sidebar-accent px-2 py-1.5 font-medium">
                    <LayoutDashboardIcon className="size-3.5 text-brand" />
                    Dashboard
                  </div>
                  <div className="flex items-center gap-2 rounded-md px-2 py-1.5 text-muted-foreground">
                    <UsersIcon className="size-3.5" />
                    Students
                  </div>
                  <div className="flex items-center gap-2 rounded-md px-2 py-1.5 text-muted-foreground">
                    <BookOpenIcon className="size-3.5" />
                    Courses &amp; Batches
                  </div>
                  <div className="flex items-center gap-2 rounded-md px-2 py-1.5 text-muted-foreground">
                    <WalletIcon className="size-3.5" />
                    Fees &amp; Finance
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-lg border bg-background/70 px-2.5 py-1.5">
                <Avatar className="size-6">
                  <AvatarFallback className="text-[10px]">IO</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">Institute Owner</p>
                  <p className="truncate text-[10px] text-muted-foreground">Owner</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col overflow-hidden rounded-xl border bg-background shadow-sm">
              <div className="flex h-11 items-center justify-between border-b px-4">
                <span className="text-xs font-medium">Header · Breadcrumb &amp; Actions</span>
                <span className="text-xs text-muted-foreground">h-14 in app</span>
              </div>
              <div className="grid gap-3 p-4 sm:grid-cols-3">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Active Students</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">1,248</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Monthly Collection</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">₹4,82,000</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Attendance</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">94.2%</p>
                </div>
              </div>
            </div>
          </div>
        </SectionCard>

        {/* 2. Colors */}
        <SectionCard
          title="Semantic Color System"
          description="OKLCH tokens adapt automatically across Light, Dark, and System themes."
        >
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {colorSwatches.map((swatch) => (
                <div key={swatch.token} className="space-y-1.5">
                  <div
                    className={`flex h-16 items-end rounded-lg p-2.5 text-xs font-medium ${swatch.className}`}
                  >
                    {swatch.name}
                  </div>
                  <p className="font-mono text-xs text-muted-foreground">
                    {swatch.token}
                  </p>
                </div>
              ))}
            </div>

            <Separator />

            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-2.5">
                <p className="text-sm font-medium">Chart Palette</p>
                <div className="grid grid-cols-5 gap-2">
                  {chartSwatches.map((chart) => (
                    <div key={chart.name} className="space-y-1">
                      <div className={`h-9 rounded-md ${chart.className}`} />
                      <p className="text-center text-[11px] text-muted-foreground">
                        {chart.name}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-sm font-medium">Semantic Status Badges</p>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status="Active" />
                  <StatusBadge status="Paid" />
                  <StatusBadge status="Upcoming" />
                  <StatusBadge status="Contacted" />
                  <StatusBadge status="Partial" />
                  <StatusBadge status="Overdue" />
                  <StatusBadge status="Completed" />
                </div>
              </div>
            </div>
          </div>
        </SectionCard>

        {/* 3. Typography & Spacing / Radius */}
        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard
            title="Typography"
            description="Geist sans for interface clarity and Geist Mono for tabular data and IDs."
          >
            <div className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground">Page Title · text-2xl font-semibold</p>
                <p className="text-2xl font-semibold tracking-tight">
                  Admissions &amp; Enrollments
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Section Title · text-base font-medium</p>
                <p className="text-base font-medium">Recent Fee Transactions</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Body · text-sm</p>
                <p className="text-sm">
                  Students can enroll in multiple courses simultaneously with independent
                  fee plans and batch assignments.
                </p>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-4 rounded-lg border bg-muted/40 p-3">
                <div>
                  <p className="text-xs text-muted-foreground">Mono &amp; Tabular Figures</p>
                  <p className="font-mono text-sm">INV-2026-0841 · STU-0194</p>
                </div>
                <p className="font-mono text-lg font-semibold tabular-nums">₹24,500.00</p>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Spacing & Border Radius"
            description="Compact rhythm tuned for data-dense tables and multi-field CRM forms."
          >
            <div className="space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Spacing Scale</p>
                <div className="space-y-2">
                  {spacingScale.map((item) => (
                    <div key={item.name} className="flex items-center gap-3 text-xs">
                      <span className="w-20 text-muted-foreground">{item.name}</span>
                      <div className={`h-2.5 rounded-full bg-brand ${item.widthClass}`} />
                      <span className="font-mono text-muted-foreground">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Border Radius</p>
                <div className="grid grid-cols-5 gap-2">
                  {radiusScale.map((item) => (
                    <div key={item.name} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`flex size-12 items-center justify-center border bg-muted/60 text-xs font-medium ${item.className}`}
                      >
                        {item.name}
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {item.computed}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </SectionCard>
        </div>

        {/* 4. Buttons, Badges & Menus */}
        <SectionCard
          title="Buttons, Menus & Tooltips"
          description="Native shadcn/ui base-nova button variants, sizes, and overlays."
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button>
                <PlusIcon data-icon="inline-start" />
                Primary
              </Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="link">Link action</Button>
              <Button disabled>Disabled</Button>
              <Button disabled variant="outline">
                <Loader2Icon className="animate-spin" data-icon="inline-start" />
                Saving
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="xs" variant="outline">
                Extra Small (xs)
              </Button>
              <Button size="sm" variant="outline">
                Small (sm)
              </Button>
              <Button size="default" variant="outline">
                Default
              </Button>
              <Button size="lg" variant="outline">
                Large (lg)
              </Button>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button size="icon" variant="outline" aria-label="Quick insight" />
                  }
                >
                  <SparklesIcon />
                </TooltipTrigger>
                <TooltipContent>Tooltip preview</TooltipContent>
              </Tooltip>

              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button size="sm" variant="outline" />}
                >
                  Actions
                  <MoreHorizontalIcon data-icon="inline-end" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Row actions</DropdownMenuLabel>
                    <DropdownMenuItem>
                      <CheckIcon />
                      Mark verified
                    </DropdownMenuItem>
                    <DropdownMenuItem>Edit details</DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive">Archive record</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </SectionCard>

        {/* 5. Inputs & Form States */}
        <SectionCard
          title="Inputs & Selection Controls"
          description="Standardized h-8 controls supporting default, search, disabled, select, and validation error states."
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <label htmlFor="ds-institute" className="text-sm font-medium">
                Institute Name
              </label>
              <Input
                id="ds-institute"
                value={sampleInput}
                onChange={(e) => setSampleInput(e.target.value)}
                placeholder="Enter institute name"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ds-search" className="text-sm font-medium">
                Search Field
              </label>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="ds-search"
                  className="pl-8"
                  placeholder="Search students..."
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Batch Filter</label>
              <Select
                value={selectedBatch}
                onValueChange={(value) => setSelectedBatch(value ?? "all")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select batch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Batches</SelectItem>
                  <SelectItem value="morning">Morning Alpha</SelectItem>
                  <SelectItem value="evening">Evening Beta</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ds-error" className="text-sm font-medium">
                Validation Error
              </label>
              <Input
                id="ds-error"
                aria-invalid="true"
                defaultValue="invalid-email"
              />
              <p className="text-xs text-destructive">
                Enter a valid institute email address.
              </p>
            </div>
          </div>
        </SectionCard>

        {/* 6. Cards & Structured Tables */}
        <div className="grid gap-6 lg:grid-cols-3">
          <Card size="sm" className="lg:col-span-1">
            <CardHeader>
              <CardTitle>Compact Card (size=&quot;sm&quot;)</CardTitle>
              <CardDescription>
                Tight 12px padding for dense sidebars and summary cards.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Enrolled Courses</span>
                <span className="font-mono font-medium tabular-nums">3</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Attendance Rate</span>
                <span className="font-mono font-medium tabular-nums">96%</span>
              </div>
            </CardContent>
            <CardFooter className="justify-between">
              <span className="text-xs text-muted-foreground">Updated today</span>
              <Badge variant="secondary">Verified</Badge>
            </CardFooter>
          </Card>

          <SectionCard
            title="Data Table Pattern"
            description="Standardized bordered table with muted headers, tabular currency alignment, and status badges."
            className="lg:col-span-2"
          >
            <DataTable
              columns={sampleColumns}
              rows={sampleRows}
              getRowKey={(row) => row.id}
            />
          </SectionCard>
        </div>

        {/* 7. Data States (Loading / Empty / Error / Success) */}
        <SectionCard
          title="Data States & Notifications"
          description="Consistent Loading, Empty, Error, and Sonner Toast patterns across every CRM screen."
        >
          <div className="grid gap-4 md:grid-cols-3">
            {/* Loading */}
            <div className="space-y-3 rounded-lg border p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Loading State</p>
                <Badge variant="outline">Skeleton</Badge>
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-8 w-1/2" />
              </div>
            </div>

            {/* Empty */}
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-4 text-center">
              <div className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <InboxIcon className="size-4" />
              </div>
              <p className="text-sm font-medium">No enquiries found</p>
              <p className="text-xs text-muted-foreground">
                Create your first enquiry or clear active filters.
              </p>
              <Button size="sm" variant="outline" className="mt-1">
                <PlusIcon data-icon="inline-start" />
                New Enquiry
              </Button>
            </div>

            {/* Error */}
            <div className="flex flex-col justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
              <div className="flex items-start gap-2.5">
                <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-destructive">
                    Unable to load fee summary
                  </p>
                  <p className="text-xs text-muted-foreground">
                    The backend request timed out. Check connectivity and retry.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => toast.info("Retry triggered")}
              >
                <RefreshCwIcon data-icon="inline-start" />
                Retry request
              </Button>
            </div>
          </div>

          <Separator className="my-5" />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Sonner Toast Triggers</p>
              <p className="text-xs text-muted-foreground">
                Verify light and dark toast surface contrast.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => toast.success("Student admission saved successfully.")}
              >
                Success Toast
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => toast.info("Fee reminder queued for 18 guardians.")}
              >
                Info Toast
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => toast.warning("Batch capacity is at 95%.")}
              >
                Warning Toast
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => toast.error("Failed to record payment. Please try again.")}
              >
                Error Toast
              </Button>
            </div>
          </div>
        </SectionCard>
      </main>
    </div>
  )
}
