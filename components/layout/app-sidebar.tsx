import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { SidebarTrialBanner } from "@/features/subscriptions"
import { getNavBadges } from "@/lib/data/sidebar"

import { InstituteSwitcher } from "./institute-switcher"
import { SidebarNav, SidebarSettingsGroup } from "./sidebar-nav"

export async function AppSidebar() {
  const badges = await getNavBadges()

  return (
    <Sidebar variant="sidebar" collapsible="icon">
      <SidebarHeader>
        <InstituteSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <SidebarNav badges={badges} />
        <SidebarSettingsGroup />
      </SidebarContent>
      <SidebarFooter>
        <SidebarTrialBanner />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
