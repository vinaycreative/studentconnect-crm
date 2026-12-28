import { NextResponse, type NextRequest } from "next/server"

import {
  AUTH_HINT_COOKIE_NAME,
  AUTH_ROUTES,
  PROTECTED_CRM_PREFIXES,
} from "@/features/auth/constants"
import { resolveLegacyCommunicationRedirect } from "@/features/communication/redirect"

const AUTH_ENTRY_PATHS = new Set<string>([
  AUTH_ROUTES.login,
  AUTH_ROUTES.registerInstitute,
  AUTH_ROUTES.forgotPassword,
])

function isProtectedCrmPath(pathname: string): boolean {
  return PROTECTED_CRM_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

function getSafeRedirectTarget(nextParam: string | null): string {
  if (
    nextParam &&
    nextParam.startsWith("/") &&
    !nextParam.startsWith("//") &&
    !AUTH_ENTRY_PATHS.has(nextParam.split("?")[0] ?? "")
  ) {
    return nextParam
  }
  return AUTH_ROUTES.home
}

function redirectNoStore(url: URL): NextResponse {
  const response = NextResponse.redirect(url)
  response.headers.set("Cache-Control", "no-store")
  return response
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const hasSessionHint =
    request.cookies.get(AUTH_HINT_COOKIE_NAME)?.value === "1"

  const legacyRedirectTarget = resolveLegacyCommunicationRedirect(
    pathname,
    search
  )
  if (legacyRedirectTarget) {
    return redirectNoStore(new URL(legacyRedirectTarget, request.url))
  }

  if (AUTH_ENTRY_PATHS.has(pathname) && hasSessionHint) {
    const target = getSafeRedirectTarget(request.nextUrl.searchParams.get("next"))
    return redirectNoStore(new URL(target, request.url))
  }

  if (isProtectedCrmPath(pathname) && !hasSessionHint) {
    const loginUrl = new URL(AUTH_ROUTES.login, request.url)
    if (pathname !== AUTH_ROUTES.home || search) {
      loginUrl.searchParams.set("next", `${pathname}${search}`)
    }
    return redirectNoStore(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
}
