import { PageHeader } from "@/components/shared/page-header"
import { SettingsSections } from "@/features/settings/settings-sections"

export const metadata = { title: "Settings" }

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Manage your institute's profile, branches, access and domains."
      />
      <SettingsSections />
    </>
  )
}
