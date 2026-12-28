"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { CircleAlertIcon, RefreshCwIcon, ShieldAlertIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { findNavItem } from "@/config/navigation"
import { HttpError } from "@/lib/http"

import { useAuthorization } from "../hooks/use-authorization"
import { useInstitute } from "../hooks/use-institute"

function RoutePermissionSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Verifying institute permissions"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={index} className="gap-0 py-0">
            <div className="border-b px-4 py-2.5">
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="space-y-2 px-4 py-3.5">
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-28" />
            </div>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="space-y-3 py-6">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    </div>
  )
}

function getAuthorizationErrorMessage(error: unknown): string {
  if (error instanceof HttpError) {
    if (error.code === "INSTITUTE_ACCESS_DENIED") {
      return "You do not have active membership access to this institute."
    }
    return error.message
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return "Unable to verify your permissions for this institute."
}

const SELF_SCOPED_CRM_ROUTES = new Set<string>([
  "/communication/notifications",
  "/communication/settings",
  "/communication/settings/notifications",
  "/settings/communication/preferences",
])

/**
 * Protects direct URL access and in-place institute switching across CRM routes.
 * Denies protected routes by default while authorization is loading or errored.
 */
export function RouteAuthorizationGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { activeInstitute } = useInstitute()
  const { isLoading, isReady, isError, error, refetch, canAccess } =
    useAuthorization()

  if (SELF_SCOPED_CRM_ROUTES.has(pathname)) {
    return children
  }

  const matchedItem = findNavItem(pathname)
  const requiresGate = Boolean(matchedItem?.access) || !matchedItem

  if (requiresGate && (isLoading || (!isReady && !isError))) {
    return <RoutePermissionSkeleton />
  }

  if (requiresGate && isError) {
    return (
      <Alert
        variant="destructive"
        className="border-destructive/30 bg-destructive/5"
      >
        <CircleAlertIcon />
        <AlertTitle>Couldn&apos;t verify permissions</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>{getAuthorizationErrorMessage(error)}</span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
            >
              <RefreshCwIcon />
              Try again
            </Button>
            {pathname !== "/dashboard" ? (
              <Button
                variant="ghost"
                size="sm"
                render={<Link href="/dashboard" />}
              >
                Dashboard
              </Button>
            ) : null}
          </div>
        </AlertDescription>
      </Alert>
    )
  }

  if (requiresGate && (!matchedItem || !canAccess(matchedItem.access))) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShieldAlertIcon className="size-6" />
          </div>
          <div className="max-w-md space-y-1">
            <h2 className="text-base font-semibold">Access restricted</h2>
            <p className="text-sm text-muted-foreground">
              You don&apos;t have permission to view{" "}
              {matchedItem ? matchedItem.title : "this page"} in{" "}
              {activeInstitute?.name ?? "this institute"}.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/dashboard" />}
          >
            Return to Dashboard
          </Button>
        </CardContent>
      </Card>
    )
  }

  return children
}
