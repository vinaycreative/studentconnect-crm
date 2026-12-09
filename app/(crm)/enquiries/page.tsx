import {
  CircleCheckIcon,
  InboxIcon,
  PhoneIcon,
  SparklesIcon,
} from "lucide-react"

import { AddButton } from "@/components/shared/add-button"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { enquiryColumns } from "@/features/enquiries/enquiry-columns"
import { getEnquiries, type EnquiryStatus } from "@/lib/data/enquiries"

export const metadata = { title: "Enquiries" }
// Rendered client-side inside AuthGuard/InstituteGuard, so SSR drops this segment during instant validation.
export const instant = false

export default async function EnquiriesPage() {
  const enquiries = await getEnquiries()
  const countBy = (status: EnquiryStatus) =>
    enquiries.filter((e) => e.status === status).length

  return (
    <>
      <PageHeader
        title="Enquiries"
        description="Track prospective students from first contact to admission."
        actions={<AddButton label="Add enquiry" ownerOnly />}
      />
      <StatGrid
        stats={[
          { label: "Total enquiries", value: enquiries.length, icon: InboxIcon },
          { label: "New", value: countBy("New"), icon: SparklesIcon },
          { label: "Contacted", value: countBy("Contacted"), icon: PhoneIcon },
          { label: "Converted", value: countBy("Converted"), icon: CircleCheckIcon },
        ]}
      />
      <SectionCard title="All enquiries">
        <DataTable columns={enquiryColumns} rows={enquiries} getRowKey={(e) => e.id} />
      </SectionCard>
    </>
  )
}
