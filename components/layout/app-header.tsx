import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

import { NotificationsMenu } from "./notifications-menu"
import { NavUser } from "./nav-user"
import { PageTitle } from "./page-title"
import { QuickCreate } from "./quick-create"
import { ThemeToggle } from "./theme-toggle"
import { getCurrentUser } from "@/lib/data/institute"

/** Top bar of every CRM page, with navigation controls and account actions. */
export async function AppHeader() {
  const user = await getCurrentUser()

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
      <SidebarTrigger className="-ml-1 text-muted-foreground" />
      <Separator
        orientation="vertical"
        className="mr-1 data-vertical:h-4 data-vertical:self-auto"
      />
      <PageTitle />
      <div className="ml-auto flex items-center gap-0.5">
        <QuickCreate />
        <NotificationsMenu />
        <ThemeToggle />
        <NavUser user={user} placement="header" />
      </div>
    </header>
  )
}
