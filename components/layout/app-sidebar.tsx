import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { SidebarTrialBanner } from "@/features/subscriptions"
import { getCurrentUser } from "@/lib/data/institute"
import { getNavBadges } from "@/lib/data/sidebar"

import { InstituteSwitcher } from "./institute-switcher"
import { NavUser } from "./nav-user"
import { QuickCreate } from "./quick-create"
import { SidebarNav, SidebarSettingsGroup } from "./sidebar-nav"

export async function AppSidebar() {
  const [user, badges] = await Promise.all([
    getCurrentUser(),
    getNavBadges(),
  ])

  return (
    <Sidebar variant="inset" collapsible="icon">
      {/* Collapsed, the logo drops 4px so it sits on the page header's centre line. */}
      <SidebarHeader className="collapsed:pt-3">
        <InstituteSwitcher />
        <QuickCreate />
      </SidebarHeader>
      {/* Visible overflow when collapsed, so the bubble's open handle can poke out. */}
      <SidebarContent className="collapsed:overflow-visible!">
        <SidebarNav badges={badges} />
        {/* Collapsed, Settings moves into the menu bubble (see SidebarNav). */}
        <SidebarSettingsGroup />
      </SidebarContent>
      <SidebarFooter>
        <SidebarTrialBanner />
        <NavUser user={user} />
      </SidebarFooter>
      {/* The edge strip toggles the open sidebar; collapsed, the bubble's arrow does that. */}
      <SidebarRail className="collapsed:hidden" />
    </Sidebar>
  )
}
