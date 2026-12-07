import { HttpError } from "@/lib/http"

const TERMINAL_SESSION_ERROR_CODES = new Set([
  "INVALID_REFRESH_TOKEN",
  "REFRESH_TOKEN_REUSED",
  "SESSION_REVOKED",
  "SESSION_EXPIRED",
  "ACCOUNT_DISABLED",
  "UNAUTHENTICATED",
])

export function isTerminalSessionError(error: unknown): boolean {
  if (!(error instanceof HttpError)) {
    return false
  }
  if (error.code && TERMINAL_SESSION_ERROR_CODES.has(error.code)) {
    return true
  }
  return error.status === 401
}

export function getLoginErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't sign you in. Please try again."
  }

  if (error.status === null) {
    return "Unable to reach the authentication server. Check your connection and try again."
  }

  if (error.status === 429) {
    return "Too many sign-in attempts. Please wait a moment and try again."
  }

  switch (error.code) {
    case "INVALID_CREDENTIALS":
      return "The email, phone number, or password you entered is incorrect."
    case "IDENTIFIER_NOT_VERIFIED":
      return "This identifier isn't verified yet. Sign in with a verified email or contact support."
    case "ACCOUNT_DISABLED":
      return "Your account has been disabled. Contact support or your institute administrator."
    case "VALIDATION_ERROR":
      return "Please enter a valid email or E.164 phone number and password."
    default:
      return error.message || "Couldn't sign you in. Please try again."
  }
}

export function getSessionExpiredMessage(code?: string): string {
  switch (code) {
    case "REFRESH_TOKEN_REUSED":
      return "Your session was revoked for security reasons. Please sign in again."
    case "SESSION_REVOKED":
      return "Your session was ended. Please sign in again."
    case "ACCOUNT_DISABLED":
      return "Your account has been disabled."
    case "SESSION_EXPIRED":
    case "INVALID_REFRESH_TOKEN":
    default:
      return "Your session has expired. Please sign in again."
  }
}
