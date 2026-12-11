"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Building2Icon, CircleAlertIcon, Loader2Icon, PaletteIcon, SaveIcon, Settings2Icon } from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
} from "@/features/institutes"
import { getSubscriptionErrorMessage } from "@/features/subscriptions"

import { useInstituteSettings, useUpdateInstituteSettings } from "../hooks/use-institute-settings"
import { instituteUpdateInputSchema } from "../schema"
import type { InstituteUpdateInput } from "../types"

const DAYS = [
  ["mon", "Mon"], ["tue", "Tue"], ["wed", "Wed"], ["thu", "Thu"],
  ["fri", "Fri"], ["sat", "Sat"], ["sun", "Sun"],
] as const
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

type FormState = {
  name: string; legal_name: string; description: string; email: string; phone: string; gstin: string
  address: string; city: string; state: string; postal_code: string; country_code: string; timezone: string; currency: string
  logo_url: string; favicon_url: string; banner_url: string; primary_color: string; secondary_color: string; accent_color: string; font_family: string; tagline: string; theme_mode: "light" | "dark" | "system"
  academic_year_start_month: string; working_days: string[]; default_class_duration_minutes: string
  email_enabled: boolean; sms_enabled: boolean; whatsapp_enabled: boolean; sender_name: string; reply_to_email: string
  fee_due_reminder_days_before: string; attendance_absence_alert: boolean; exam_schedule_reminder_hours_before: string
  date_format: "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD"; time_format: "12h" | "24h"; student_code_prefix: string; receipt_prefix: string
}

const blank = (value: unknown) => (typeof value === "string" ? value : "")
const objectValue = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}

function toForm(institute: { [key: string]: unknown }): FormState {
  const branding = objectValue(institute.branding)
  const settings = objectValue(institute.settings)
  const academic = objectValue(settings.academic)
  const communication = objectValue(settings.communication)
  const reminders = objectValue(settings.reminders)
  const operations = objectValue(settings.operations)
  return {
    name: blank(institute.name), legal_name: blank(institute.legal_name), description: blank(institute.description), email: blank(institute.email), phone: blank(institute.phone), gstin: blank(institute.gstin), address: blank(institute.address), city: blank(institute.city), state: blank(institute.state), postal_code: blank(institute.postal_code), country_code: blank(institute.country_code), timezone: blank(institute.timezone), currency: blank(institute.currency),
    logo_url: blank(branding.logo_url), favicon_url: blank(branding.favicon_url), banner_url: blank(branding.banner_url), primary_color: blank(branding.primary_color), secondary_color: blank(branding.secondary_color), accent_color: blank(branding.accent_color), font_family: blank(branding.font_family), tagline: blank(branding.tagline), theme_mode: branding.theme_mode === "light" || branding.theme_mode === "dark" ? branding.theme_mode : "system",
    academic_year_start_month: String(academic.academic_year_start_month ?? 6), working_days: Array.isArray(academic.working_days) ? academic.working_days.filter((day): day is string => typeof day === "string") : ["mon", "tue", "wed", "thu", "fri"], default_class_duration_minutes: String(academic.default_class_duration_minutes ?? 60),
    email_enabled: communication.email_enabled !== false, sms_enabled: communication.sms_enabled === true, whatsapp_enabled: communication.whatsapp_enabled === true, sender_name: blank(communication.sender_name), reply_to_email: blank(communication.reply_to_email),
    fee_due_reminder_days_before: Array.isArray(reminders.fee_due_reminder_days_before) ? reminders.fee_due_reminder_days_before.join(", ") : "7, 3, 0", attendance_absence_alert: reminders.attendance_absence_alert !== false, exam_schedule_reminder_hours_before: String(reminders.exam_schedule_reminder_hours_before ?? 24),
    date_format: operations.date_format === "MM/DD/YYYY" || operations.date_format === "YYYY-MM-DD" ? operations.date_format : "DD/MM/YYYY", time_format: operations.time_format === "24h" ? "24h" : "12h", student_code_prefix: blank(operations.student_code_prefix) || "STU", receipt_prefix: blank(operations.receipt_prefix) || "REC",
  }
}

const cleanNullable = (value: string) => value.trim() || null
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
export function parseReminderDays(value: string): number[] {
  if (value.trim() === "") return []
  return value.split(",").map((part) => part.trim() === "" ? Number.NaN : Number(part.trim()))
}

function buildPayload(form: FormState, initial: FormState): InstituteUpdateInput {
  const payload: Record<string, unknown> = {}
  const scalarFields = ["name", "legal_name", "description", "email", "phone", "gstin", "address", "city", "state", "postal_code", "country_code", "timezone", "currency"] as const
  for (const field of scalarFields) {
    const normalize = (input: string) => field === "phone" ? input.trim().replace(/[\s\-()]/g, "") : field === "email" ? input.trim().toLowerCase() : field === "gstin" || field === "country_code" || field === "currency" ? input.trim().toUpperCase() : input.trim()
    const value = field === "name" || field === "country_code" || field === "timezone" || field === "currency" ? normalize(form[field]) : cleanNullable(normalize(form[field]))
    const previous = field === "name" || field === "country_code" || field === "timezone" || field === "currency" ? normalize(initial[field]) : cleanNullable(normalize(initial[field]))
    if (value !== previous) payload[field] = value
  }

  const branding: Record<string, unknown> = {}
  for (const field of ["logo_url", "favicon_url", "banner_url", "primary_color", "secondary_color", "accent_color", "font_family", "tagline"] as const) {
    const value = cleanNullable(form[field]); const previous = cleanNullable(initial[field])
    if (value !== previous) branding[field] = value
  }
  if (form.theme_mode !== initial.theme_mode) branding.theme_mode = form.theme_mode
  if (Object.keys(branding).length) payload.branding = branding

  const academic: Record<string, unknown> = {}
  if (form.academic_year_start_month !== initial.academic_year_start_month) academic.academic_year_start_month = Number(form.academic_year_start_month)
  if (!same(form.working_days, initial.working_days)) academic.working_days = form.working_days
  if (form.default_class_duration_minutes !== initial.default_class_duration_minutes) academic.default_class_duration_minutes = Number(form.default_class_duration_minutes)
  const communication: Record<string, unknown> = {}
  for (const field of ["email_enabled", "sms_enabled", "whatsapp_enabled"] as const) if (form[field] !== initial[field]) communication[field] = form[field]
  for (const field of ["sender_name", "reply_to_email"] as const) if (cleanNullable(form[field]) !== cleanNullable(initial[field])) communication[field] = cleanNullable(form[field])
  const reminders: Record<string, unknown> = {}
  const reminderDays = parseReminderDays(form.fee_due_reminder_days_before)
  const initialDays = parseReminderDays(initial.fee_due_reminder_days_before)
  if (!same(reminderDays, initialDays)) reminders.fee_due_reminder_days_before = reminderDays
  if (form.attendance_absence_alert !== initial.attendance_absence_alert) reminders.attendance_absence_alert = form.attendance_absence_alert
  if (form.exam_schedule_reminder_hours_before !== initial.exam_schedule_reminder_hours_before) reminders.exam_schedule_reminder_hours_before = Number(form.exam_schedule_reminder_hours_before)
  const operations: Record<string, unknown> = {}
  for (const field of ["date_format", "time_format", "student_code_prefix", "receipt_prefix"] as const) if (form[field] !== initial[field]) operations[field] = field.includes("prefix") ? form[field].trim().toUpperCase() : form[field]
  const sections = { academic, communication, reminders, operations }
  const changedSettings = Object.fromEntries(Object.entries(sections).filter(([, value]) => Object.keys(value).length))
  if (Object.keys(changedSettings).length) payload.settings = changedSettings
  return instituteUpdateInputSchema.parse(payload)
}

function TextField({ label, value, onChange, disabled, type = "text", maxLength, error, placeholder }: { label: string; value: string; onChange: (value: string) => void; disabled: boolean; type?: string; maxLength?: number; error?: string; placeholder?: string }) {
  return <Field data-invalid={Boolean(error)}><FieldLabel>{label}</FieldLabel><Input type={type} value={value} maxLength={maxLength} placeholder={placeholder} disabled={disabled} aria-invalid={Boolean(error)} onChange={(event) => onChange(event.target.value)} /><FieldError errors={error ? [{ message: error }] : []} /></Field>
}

export function InstituteSettingsView() {
  const { activeInstitute } = useInstitute()
  const authorization = useAuthorization()
  const { businessOperationsEnabled } = useInstituteEntitlements()
  const canRead = authorization.canAccess({ anyPermissions: ["institute.read", "institute.update"] })
  const hasUpdatePermission = authorization.canAccess({ anyPermissions: ["institute.update"] })
  const isInstituteActive = activeInstitute?.status === "active"
  const canUpdate = hasUpdatePermission && isInstituteActive && businessOperationsEnabled
  const query = useInstituteSettings({ enabled: canRead })
  const mutation = useUpdateInstituteSettings()
  const [draft, setDraft] = useState<FormState | null>(null)
  const [error, setError] = useState<string | null>(null)

  const serverForm = query.data ? toForm(query.data as unknown as { [key: string]: unknown }) : null
  const form = draft ?? serverForm
  const initial = serverForm
  const set = <K extends keyof FormState>(field: K, value: FormState[K] | null) => setDraft((current) => { const base = current ?? serverForm; return base && value !== null ? { ...base, [field]: value } : current })

  const submit = async () => {
    if (!form || !initial) return
    setError(null)
    try {
      const payload = buildPayload(form, initial)
      const updated = await mutation.mutateAsync({ instituteId: query.data!.id, input: payload })
      const next = toForm(updated as unknown as { [key: string]: unknown })
      setDraft(next)
      toast.success("Institute settings saved")
    } catch (cause) {
      const message = getSubscriptionErrorMessage(
        cause,
        "Couldn’t save institute settings."
      )
      setError(message); toast.error(message)
    }
  }

  if (!authorization.isReady || query.isPending) return <div className="space-y-6"><PageHeader title="Institute profile & settings" description="Loading institute configuration…" /><Skeleton className="h-80 w-full" /><Skeleton className="h-64 w-full" /></div>
  if (!canRead) return <Alert><CircleAlertIcon /><AlertDescription>Your role does not have permission to read institute settings.</AlertDescription></Alert>
  if (query.isError || !form || !initial) return <Alert variant="destructive"><CircleAlertIcon /><AlertDescription className="flex items-center justify-between gap-4">Couldn’t load institute settings. <Button variant="outline" size="sm" onClick={() => void query.refetch()}>Retry</Button></AlertDescription></Alert>

  const disabled = !canUpdate || mutation.isPending
  const readOnlyNotice = !hasUpdatePermission
    ? "You have read-only access. Ask an institute administrator for institute.update permission to make changes."
    : !isInstituteActive
      ? "Institute profile changes are unavailable until this institute is active."
      : !businessOperationsEnabled
        ? "An active subscription or trial is required to update institute settings. Existing settings remain readable."
        : null
  return <div className="space-y-6">
    <PageHeader title="Institute profile & settings" description="Manage institute-wide identity, communication and operating preferences. These settings are independent of the selected branch." />
    {readOnlyNotice ? <Alert><CircleAlertIcon /><AlertDescription>{readOnlyNotice}</AlertDescription></Alert> : null}
    {error ? <Alert variant="destructive"><CircleAlertIcon /><AlertDescription>{error}</AlertDescription></Alert> : null}

    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Building2Icon className="size-4 text-muted-foreground" />General profile</CardTitle><CardDescription>Keep the legal and contact information shown across the institute.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="grid gap-4 md:grid-cols-2"><TextField label="Institute name" value={form.name} onChange={(v) => set("name", v)} disabled={disabled} maxLength={160} /><TextField label="Legal name" value={form.legal_name} onChange={(v) => set("legal_name", v)} disabled={disabled} maxLength={200} /><TextField label="Email" value={form.email} onChange={(v) => set("email", v)} disabled={disabled} type="email" maxLength={320} /><TextField label="Phone" value={form.phone} onChange={(v) => set("phone", v)} disabled={disabled} placeholder="+919876543210" /><TextField label="GSTIN" value={form.gstin} onChange={(v) => set("gstin", v)} disabled={disabled} maxLength={20} /><TextField label="Postal code" value={form.postal_code} onChange={(v) => set("postal_code", v)} disabled={disabled} maxLength={20} /><TextField label="City" value={form.city} onChange={(v) => set("city", v)} disabled={disabled} maxLength={120} /><TextField label="State" value={form.state} onChange={(v) => set("state", v)} disabled={disabled} maxLength={120} /></div><Field><FieldLabel>Description</FieldLabel><Textarea value={form.description} maxLength={1000} disabled={disabled} onChange={(event) => set("description", event.target.value)} /></Field><Field><FieldLabel>Address</FieldLabel><Textarea value={form.address} maxLength={500} disabled={disabled} onChange={(event) => set("address", event.target.value)} /></Field><div className="grid gap-4 md:grid-cols-3"><TextField label="Country code" value={form.country_code} onChange={(v) => set("country_code", v)} disabled={disabled} maxLength={2} /><TextField label="Timezone (IANA)" value={form.timezone} onChange={(v) => set("timezone", v)} disabled={disabled} maxLength={80} /><TextField label="Currency" value={form.currency} onChange={(v) => set("currency", v)} disabled={disabled} maxLength={3} /></div></CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2"><PaletteIcon className="size-4 text-muted-foreground" />Branding</CardTitle><CardDescription>Use hosted HTTP(S) image URLs. File uploads are not part of this settings API.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="grid gap-4 md:grid-cols-2"><TextField label="Logo URL" value={form.logo_url} onChange={(v) => set("logo_url", v)} disabled={disabled} /><TextField label="Favicon URL" value={form.favicon_url} onChange={(v) => set("favicon_url", v)} disabled={disabled} /><TextField label="Banner URL" value={form.banner_url} onChange={(v) => set("banner_url", v)} disabled={disabled} /><TextField label="Font family" value={form.font_family} onChange={(v) => set("font_family", v)} disabled={disabled} maxLength={80} /><TextField label="Primary color" value={form.primary_color} onChange={(v) => set("primary_color", v)} disabled={disabled} placeholder="#1A73E8" /><TextField label="Secondary color" value={form.secondary_color} onChange={(v) => set("secondary_color", v)} disabled={disabled} placeholder="#64748B" /><TextField label="Accent color" value={form.accent_color} onChange={(v) => set("accent_color", v)} disabled={disabled} placeholder="#10B981" /><TextField label="Tagline" value={form.tagline} onChange={(v) => set("tagline", v)} disabled={disabled} maxLength={200} /></div><Field><FieldLabel>Theme mode</FieldLabel><Select value={form.theme_mode} disabled={disabled} onValueChange={(value) => set("theme_mode", value as FormState["theme_mode"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="system">System</SelectItem><SelectItem value="light">Light</SelectItem><SelectItem value="dark">Dark</SelectItem></SelectContent></Select></Field></CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Settings2Icon className="size-4 text-muted-foreground" />Academic, communication & operations</CardTitle><CardDescription>Institute-wide defaults for classes, messages, reminders and generated codes.</CardDescription></CardHeader><CardContent className="space-y-6"><section className="space-y-4"><h3 className="text-sm font-medium">Academic</h3><div className="grid gap-4 md:grid-cols-2"><Field><FieldLabel>Academic year starts in</FieldLabel><Select value={form.academic_year_start_month} disabled={disabled} onValueChange={(value) => set("academic_year_start_month", value)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{MONTHS.map((month, index) => <SelectItem key={month} value={String(index + 1)}>{month}</SelectItem>)}</SelectContent></Select></Field><TextField label="Default class duration (minutes)" value={form.default_class_duration_minutes} onChange={(v) => set("default_class_duration_minutes", v)} disabled={disabled} type="number" /></div><Field><FieldLabel>Working days</FieldLabel><div className="flex flex-wrap gap-2">{DAYS.map(([value, label]) => <label key={value} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><Checkbox checked={form.working_days.includes(value)} disabled={disabled} onCheckedChange={(checked) => set("working_days", checked ? [...form.working_days, value] : form.working_days.filter((day) => day !== value))} />{label}</label>)}</div><FieldDescription>Select at least one day.</FieldDescription></Field></section><section className="space-y-4"><h3 className="text-sm font-medium">Communication</h3><div className="flex flex-wrap gap-4">{([["email_enabled", "Email"], ["sms_enabled", "SMS"], ["whatsapp_enabled", "WhatsApp"]] as const).map(([field, label]) => <label key={field} className="flex items-center gap-2 text-sm"><Checkbox checked={form[field]} disabled={disabled} onCheckedChange={(checked) => set(field, checked === true)} />{label} enabled</label>)}</div><div className="grid gap-4 md:grid-cols-2"><TextField label="Sender name" value={form.sender_name} onChange={(v) => set("sender_name", v)} disabled={disabled} maxLength={100} /><TextField label="Reply-to email" value={form.reply_to_email} onChange={(v) => set("reply_to_email", v)} disabled={disabled} type="email" /></div></section><section className="space-y-4"><h3 className="text-sm font-medium">Reminders</h3><div className="grid gap-4 md:grid-cols-3"><TextField label="Fee reminder days before" value={form.fee_due_reminder_days_before} onChange={(v) => set("fee_due_reminder_days_before", v)} disabled={disabled} /><TextField label="Exam reminder (hours before)" value={form.exam_schedule_reminder_hours_before} onChange={(v) => set("exam_schedule_reminder_hours_before", v)} disabled={disabled} type="number" /><label className="flex items-center gap-2 pt-6 text-sm"><Checkbox checked={form.attendance_absence_alert} disabled={disabled} onCheckedChange={(checked) => set("attendance_absence_alert", checked === true)} />Attendance absence alerts</label></div><FieldDescription>Enter fee reminder days as a comma-separated list, such as 7, 3, 0.</FieldDescription></section><section className="space-y-4"><h3 className="text-sm font-medium">Operations</h3><div className="grid gap-4 md:grid-cols-2"><Field><FieldLabel>Date format</FieldLabel><Select value={form.date_format} disabled={disabled} onValueChange={(value) => set("date_format", value as FormState["date_format"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem><SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem><SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem></SelectContent></Select></Field><Field><FieldLabel>Time format</FieldLabel><Select value={form.time_format} disabled={disabled} onValueChange={(value) => set("time_format", value as FormState["time_format"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="12h">12-hour</SelectItem><SelectItem value="24h">24-hour</SelectItem></SelectContent></Select></Field><TextField label="Student code prefix" value={form.student_code_prefix} onChange={(v) => set("student_code_prefix", v)} disabled={disabled} maxLength={12} /><TextField label="Receipt prefix" value={form.receipt_prefix} onChange={(v) => set("receipt_prefix", v)} disabled={disabled} maxLength={12} /></div></section></CardContent></Card>
    {canUpdate ? <div className="flex justify-end"><Button size="lg" disabled={disabled} onClick={() => void submit()}>{mutation.isPending ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}Save changes</Button></div> : null}
  </div>
}
