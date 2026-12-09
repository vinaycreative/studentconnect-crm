"use client"

import { useEffect, type ReactNode } from "react"
import {
  Building2Icon,
  CircleAlertIcon,
  GraduationCapIcon,
  Loader2Icon,
  LogOutIcon,
  RefreshCwIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useAuth, useLogout } from "@/features/auth"

import { useInstitute } from "../hooks/use-institute"
import {
  initializeInstituteContext,
  isSelectableInstitute,
} from "../service"
import type { InstituteWithMembership } from "../types"

export function getInstituteInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0)

  if (words.length === 0) {
    return "SC"
  }
  if (words.length === 1) {
    const clean = words[0].replace(/[^a-zA-Z0-9]/g, "")
    return (clean.slice(0, 2) || "SC").toUpperCase()
  }

  const first = words[0].replace(/[^a-zA-Z0-9]/g, "").charAt(0)
  const second = words[1].replace(/[^a-zA-Z0-9]/g, "").charAt(0)
  return `${first}${second}`.toUpperCase() || "SC"
}

function InstituteLoadingScreen({ label }: { label: string }) {
  return (
    <div
      className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background px-6 text-center"
      aria-busy="true"
      aria-label={label}
    >
      <div className="flex size-11 items-center justify-center rounded-full bg-brand/10 text-brand ring-1 ring-brand/20">
        <GraduationCapIcon className="size-5" />
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" />
        <span>{label}</span>
      </div>
    </div>
  )
}

function InstituteEmptyScreen({
  onRetry,
  onSignOut,
  isSigningOut,
}: {
  onRetry: () => void
  onSignOut: () => void
  isSigningOut: boolean
}) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Building2Icon className="size-6" />
          </div>
          <CardTitle className="text-lg">No accessible institutes</CardTitle>
          <CardDescription>
            Your account does not have an active membership in any institute
            yet. Ask an institute owner for access or check back shortly.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" className="w-full sm:flex-1" onClick={onRetry}>
            <RefreshCwIcon />
            Refresh
          </Button>
          <Button
            variant="ghost"
            className="w-full sm:flex-1"
            disabled={isSigningOut}
            onClick={onSignOut}
          >
            {isSigningOut ? <Loader2Icon className="animate-spin" /> : <LogOutIcon />}
            Sign out
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

function InstituteErrorScreen({
  message,
  onRetry,
  onSignOut,
  isSigningOut,
}: {
  message: string
  onRetry: () => void
  onSignOut: () => void
  isSigningOut: boolean
}) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <CircleAlertIcon className="size-6" />
          </div>
          <CardTitle className="text-lg">Couldn&apos;t load institute context</CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-col gap-2 sm:flex-row">
          <Button className="w-full sm:flex-1" onClick={onRetry}>
            <RefreshCwIcon />
            Try again
          </Button>
          <Button
            variant="outline"
            className="w-full sm:flex-1"
            disabled={isSigningOut}
            onClick={onSignOut}
          >
            {isSigningOut ? <Loader2Icon className="animate-spin" /> : <LogOutIcon />}
            Sign out
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

function InstituteSelectionScreen({
  institutes,
  isSwitching,
  pendingInstituteId,
  error,
  onSelect,
  onSignOut,
  isSigningOut,
}: {
  institutes: InstituteWithMembership[]
  isSwitching: boolean
  pendingInstituteId: string | null
  error: string | null
  onSelect: (instituteId: string) => void
  onSignOut: () => void
  isSigningOut: boolean
}) {
  const selectable = institutes.filter(isSelectableInstitute)

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <GraduationCapIcon className="size-5" />
          </div>
          <CardTitle className="text-lg">Choose an institute</CardTitle>
          <CardDescription>
            Select the institute workspace you want to open.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            {selectable.map((institute) => {
              const isPending = isSwitching && pendingInstituteId === institute.id
              const location = [institute.city, institute.state]
                .filter(Boolean)
                .join(", ")

              return (
                <button
                  key={institute.id}
                  type="button"
                  disabled={isSwitching}
                  onClick={() => onSelect(institute.id)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:bg-accent focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted text-xs font-semibold">
                    {getInstituteInitials(institute.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold">
                        {institute.name}
                      </span>
                      {institute.membership?.is_owner ? (
                        <Badge variant="secondary" className="text-[10px]">
                          Owner
                        </Badge>
                      ) : null}
                      {institute.status === "pending" ? (
                        <Badge className="bg-amber-50 text-amber-700 text-[10px] dark:bg-amber-950 dark:text-amber-300">
                          Setup pending
                        </Badge>
                      ) : null}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {[institute.code, location].filter(Boolean).join(" · ") ||
                        "StudentConnect CRM"}
                    </p>
                  </div>
                  {isPending ? (
                    <Loader2Icon className="size-4 shrink-0 animate-spin text-muted-foreground" />
                  ) : null}
                </button>
              )
            })}
          </div>
        </CardContent>
        <CardFooter className="justify-between border-t pt-4">
          <span className="text-xs text-muted-foreground">
            {selectable.length} institutes available
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={isSigningOut || isSwitching}
            onClick={onSignOut}
          >
            {isSigningOut ? <Loader2Icon className="animate-spin" /> : <LogOutIcon />}
            Sign out
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

/**
 * Establishes and validates the active institute context before rendering CRM pages.
 */
export function InstituteGuard({ children }: { children: ReactNode }) {
  const { isAuthenticated, account } = useAuth()
  const {
    initializedForAccountId,
    initStatus,
    accessibleInstitutes,
    instituteId,
    isSwitching,
    pendingInstituteId,
    error,
    switchInstitute,
    retryInitialization,
  } = useInstitute()
  const logoutMutation = useLogout()

  useEffect(() => {
    if (!isAuthenticated || !account?.id) {
      return
    }
    if (initializedForAccountId !== account.id || initStatus === "idle") {
      void initializeInstituteContext(account.id)
    }
  }, [account?.id, initStatus, initializedForAccountId, isAuthenticated])

  if (!isAuthenticated || !account?.id || initializedForAccountId !== account.id) {
    return <InstituteLoadingScreen label="Loading your institutes…" />
  }

  if (
    initStatus === "idle" ||
    initStatus === "discovering" ||
    (initStatus === "switching" && !instituteId)
  ) {
    return (
      <InstituteLoadingScreen
        label={
          initStatus === "switching"
            ? "Opening institute workspace…"
            : "Loading your institutes…"
        }
      />
    )
  }

  if (initStatus === "empty") {
    return (
      <InstituteEmptyScreen
        onRetry={() => void retryInitialization()}
        onSignOut={() => logoutMutation.mutate()}
        isSigningOut={logoutMutation.isPending}
      />
    )
  }

  if (initStatus === "error" && !instituteId) {
    return (
      <InstituteErrorScreen
        message={error ?? "Couldn't load your institutes."}
        onRetry={() => void retryInitialization()}
        onSignOut={() => logoutMutation.mutate()}
        isSigningOut={logoutMutation.isPending}
      />
    )
  }

  if (initStatus === "selecting_required" && !instituteId) {
    return (
      <InstituteSelectionScreen
        institutes={accessibleInstitutes}
        isSwitching={isSwitching}
        pendingInstituteId={pendingInstituteId}
        error={error}
        onSelect={(id) => {
          void switchInstitute(id).catch(() => {})
        }}
        onSignOut={() => logoutMutation.mutate()}
        isSigningOut={logoutMutation.isPending}
      />
    )
  }

  return children
}
