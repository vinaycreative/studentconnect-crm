import { AppHeader } from "@/components/layout/app-header"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AuthGuard } from "@/features/auth"
import { InstituteGuard, InstituteScopedContent } from "@/features/institutes"

// Shared shell for every CRM page: sidebar, header and the page content.
// The shell is exactly one screen tall; only <main> scrolls, so the
// header stays in place. `overflow-clip` (not `overflow-hidden`) because a
// hidden box can still be scrolled by focus, find-in-page or scrollIntoView,
// which would push the header out of view.
export default function CrmLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthGuard>
      <InstituteGuard>
        <SidebarProvider className="h-svh overflow-clip">
          <AppSidebar />
          {/* Collapsed, the panel runs under the floating icon rail: the header
              line reaches back to the logo and the content steps right. */}
          <SidebarInset className="min-h-0 overflow-clip">
            <AppHeader />
            <main className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-4 transition-[padding] duration-200 ease-linear *:shrink-0 md:p-6 page-collapsed:pl-20">
              <InstituteScopedContent>{children}</InstituteScopedContent>
            </main>
          </SidebarInset>
        </SidebarProvider>
      </InstituteGuard>
    </AuthGuard>
  )
}
