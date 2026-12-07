import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { getNotifications } from "@/lib/data/notifications"

import { NotificationsMenu } from "./notifications-menu"
import { PageTitle } from "./page-title"
import { ThemeToggle } from "./theme-toggle"

/**
 * Top bar of every page: sidebar toggle and page name on the left,
 * notifications and theme on the right. While the desktop sidebar is
 * collapsed the toggle hides (the arrow on the sidebar bubble opens it).
 */
export async function AppHeader() {
  const notifications = await getNotifications()

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4 transition-[margin,padding] duration-200 ease-linear page-collapsed:ml-2 page-collapsed:pl-11">
      <SidebarTrigger className="-ml-1 text-muted-foreground page-collapsed:hidden" />
      {/* Divides the toggle (or, collapsed, the sidebar logo) from the page name. */}
      <Separator
        orientation="vertical"
        className="mr-1 data-vertical:h-4 data-vertical:self-auto"
      />
      <PageTitle />
      <div className="ml-auto flex items-center gap-0.5">
        <NotificationsMenu notifications={notifications} />
        <ThemeToggle />
      </div>
    </header>
  )
}
