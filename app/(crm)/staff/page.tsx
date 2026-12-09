import {
  BriefcaseIcon,
  CircleCheckIcon,
  ShieldCheckIcon,
} from "lucide-react"

import { AddButton } from "@/components/shared/add-button"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { staffColumns } from "@/features/staff/staff-columns"
import { getStaff } from "@/lib/data/staff"

export const metadata = { title: "Staff Management" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default async function StaffPage() {
  const staff = await getStaff()
  const active = staff.filter((u) => u.status === "Active").length
  const roles = new Set(staff.map((u) => u.role)).size

  return (
    <>
      <PageHeader
        title="Staff Management"
        description="Employees, their roles and what they can access."
        actions={<AddButton label="Add employee" permission="employees.manage" />}
      />
      <StatGrid
        stats={[
          { label: "Staff members", value: staff.length, icon: BriefcaseIcon },
          { label: "Active", value: active, icon: CircleCheckIcon },
          { label: "Roles in use", value: roles, icon: ShieldCheckIcon },
        ]}
      />
      <SectionCard title="All staff">
        <DataTable columns={staffColumns} rows={staff} getRowKey={(u) => u.id} />
      </SectionCard>
    </>
  )
}
