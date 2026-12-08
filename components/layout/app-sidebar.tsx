import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarRail,
} from "@/components/ui/sidebar"
import { SidebarTrialBanner } from "@/features/subscriptions"
import { settingsNavItem } from "@/config/navigation"
import { getCurrentUser, getUserInstitutes } from "@/lib/data/institute"
import { getNavBadges } from "@/lib/data/sidebar"

import { InstituteSwitcher } from "./institute-switcher"
import { NavLink } from "./nav-link"
import { NavUser } from "./nav-user"
import { QuickCreate } from "./quick-create"
import { SidebarNav } from "./sidebar-nav"

const SettingsIcon = settingsNavItem.icon

export async function AppSidebar() {
  const [institutes, user, badges] = await Promise.all([
    getUserInstitutes(),
    getCurrentUser(),
    getNavBadges(),
  ])

  return (
    <Sidebar variant="inset" collapsible="icon">
      {/* Collapsed, the logo drops 4px so it sits on the page header's centre line. */}
      <SidebarHeader className="collapsed:pt-3">
        <InstituteSwitcher institutes={institutes} />
        <QuickCreate />
      </SidebarHeader>
      {/* Visible overflow when collapsed, so the bubble's open handle can poke out. */}
      <SidebarContent className="collapsed:overflow-visible!">
        <SidebarNav badges={badges} />
        {/* Collapsed, Settings moves into the menu bubble (see SidebarNav). */}
        <SidebarGroup className="mt-auto collapsed:hidden">
          <SidebarMenu>
            <NavLink
              href={settingsNavItem.href}
              title={settingsNavItem.title}
              icon={
                <SettingsIcon className="duration-500! group-hover/menu-button:rotate-90" />
              }
            />
          </SidebarMenu>
        </SidebarGroup>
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
