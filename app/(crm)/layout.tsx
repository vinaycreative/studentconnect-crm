import { Suspense } from "react"
import { AppHeader } from "@/components/layout/app-header"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AuthGuard } from "@/features/auth"
import {
  InstituteGuard,
  InstituteScopedContent,
  RouteAuthorizationGuard,
} from "@/features/institutes"
import { SubscriptionReadOnlyBanner } from "@/features/subscriptions"

// Shared shell for every CRM page: sidebar, header and the page content.
// The shell is exactly one screen tall; only <main> scrolls, so the
// header stays in place. `overflow-clip` (not `overflow-hidden`) because a
// hidden box can still be scrolled by focus, find-in-page or scrollIntoView,
// which would push the header out of view.
export default function CrmLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<div className="h-svh animate-pulse bg-background" aria-busy="true" />}>
    <AuthGuard>
      <InstituteGuard>
        <SidebarProvider className="h-svh overflow-clip">
          <Suspense fallback={null}><AppSidebar /></Suspense>
          {/* Collapsed, the panel runs under the floating icon rail: the header
              line reaches back to the logo and the content steps right. */}
          <SidebarInset className="relative min-h-0 overflow-clip">
            <Suspense fallback={<div className="h-14 shrink-0 border-b" aria-hidden="true" />}><AppHeader /></Suspense>
            <SubscriptionReadOnlyBanner />
            <InstituteScopedContent>
              <Suspense fallback={<div className="space-y-3 p-6" aria-busy="true"><div className="h-7 w-48 animate-pulse rounded bg-muted"/><div className="h-40 animate-pulse rounded-xl bg-muted"/></div>}><RouteAuthorizationGuard>{children}</RouteAuthorizationGuard></Suspense>
            </InstituteScopedContent>
          </SidebarInset>
        </SidebarProvider>
      </InstituteGuard>
    </AuthGuard>
    </Suspense>
  )
}
