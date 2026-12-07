"use client"

import { useEffect, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { GraduationCapIcon, Loader2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"

import { AUTH_ROUTES } from "../constants"
import { useAuth } from "../hooks/use-auth"

function buildLoginRedirectHref(pathname: string): string {
  if (!pathname || pathname === AUTH_ROUTES.home || pathname === "/") {
    return AUTH_ROUTES.login
  }
  return `${AUTH_ROUTES.login}?next=${encodeURIComponent(pathname)}`
}

function SessionVerifyingScreen() {
  return (
    <div
      className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background px-6 text-center"
      aria-busy="true"
      aria-label="Restoring your session"
    >
      <div className="flex size-11 items-center justify-center rounded-full bg-brand/10 text-brand ring-1 ring-brand/20">
        <GraduationCapIcon className="size-5" />
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" />
        <span>Verifying your session…</span>
      </div>
    </div>
  )
}

export function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const {
    status,
    isAuthenticated,
    account,
    isAccountLoading,
    isAccountError,
    refetchAccount,
  } = useAuth()

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(buildLoginRedirectHref(pathname))
    }
  }, [pathname, router, status])

  if (status === "initializing") {
    return <SessionVerifyingScreen />
  }

  if (status === "unauthenticated" || !isAuthenticated) {
    return <SessionVerifyingScreen />
  }

  if (!account) {
    if (isAccountError) {
      return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
          <p className="text-sm text-muted-foreground">
            Couldn&apos;t load your account details.
          </p>
          <Button variant="outline" onClick={() => void refetchAccount()}>
            Try again
          </Button>
        </div>
      )
    }
    if (isAccountLoading) {
      return <SessionVerifyingScreen />
    }
    return <SessionVerifyingScreen />
  }

  return children
}
