import { HttpError } from "@/lib/http"

/** Shown when NEXT_PUBLIC_API_BASE_URL is missing, so the request never left the app. */
const CONFIG_ERROR_MESSAGE =
  "The app isn't connected to the server yet (NEXT_PUBLIC_API_BASE_URL is not set). Please contact support."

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

  if (error.code === "CONFIG_ERROR") {
    return CONFIG_ERROR_MESSAGE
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

export function getRegisterInstituteErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't register your institute. Please try again."
  }

  if (error.code === "CONFIG_ERROR") {
    return CONFIG_ERROR_MESSAGE
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.status === 429) {
    return "Too many registration attempts. Please wait a moment and try again."
  }

  if (error.status === 409) {
    return (
      error.message ||
      "An account or institute with these details already exists. Try signing in or using a different email."
    )
  }

  if (error.code === "VALIDATION_ERROR") {
    return (
      error.message ||
      "Please check your institute and owner details and try again."
    )
  }

  return error.message || "Couldn't register your institute. Please try again."
}

export function getActivationStatusErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't check your activation link. Please try again."
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.status === 429) {
    return "Too many requests. Please wait a moment and try again."
  }

  if (error.code === "VALIDATION_ERROR") {
    return "This activation link format isn't valid."
  }

  return error.message || "Couldn't check your activation link. Please try again."
}

export function getActivateAccountErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't activate your account. Please try again."
  }

  if (error.code === "CONFIG_ERROR") {
    return CONFIG_ERROR_MESSAGE
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.status === 429) {
    return "Too many activation attempts. Please wait a moment and try again."
  }

  switch (error.code) {
    case "ACTIVATION_TOKEN_EXPIRED":
      return "This activation link has expired. Request a new activation link below."
    case "INVALID_ACTIVATION_TOKEN":
      return "This activation link is invalid or has already been used."
    case "VALIDATION_ERROR":
      return (
        error.message || "Please enter a password that meets all requirements."
      )
    default:
      return (
        error.message || "Couldn't activate your account. Please try again."
      )
  }
}

export function getResendActivationErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't send a new activation link. Please try again."
  }

  if (error.code === "CONFIG_ERROR") {
    return CONFIG_ERROR_MESSAGE
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.code === "ACTIVATION_RESEND_COOLDOWN" || error.status === 429) {
    return "Please wait a moment before requesting another activation link."
  }

  if (error.code === "VALIDATION_ERROR") {
    return "Please enter a valid email address."
  }

  return (
    error.message || "Couldn't send a new activation link. Please try again."
  )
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

export function getForgotPasswordErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't send a reset link. Please try again."
  }

  if (error.code === "CONFIG_ERROR") {
    return CONFIG_ERROR_MESSAGE
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.status === 429) {
    return "Too many requests. Please wait a moment and try again."
  }

  if (error.code === "VALIDATION_ERROR") {
    return "Please enter a valid email address."
  }

  return error.message || "Couldn't send a reset link. Please try again."
}

export function getResetPasswordErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't reset your password. Please try again."
  }

  if (error.code === "CONFIG_ERROR") {
    return CONFIG_ERROR_MESSAGE
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.status === 429) {
    return "Too many password reset attempts. Please wait a moment and try again."
  }

  switch (error.code) {
    case "INVALID_PASSWORD_RESET_TOKEN":
      return "This reset link is invalid or expired. Request a new link."
    case "VALIDATION_ERROR":
      return (
        error.message || "Please enter a password that meets all requirements."
      )
    default:
      return error.message || "Couldn't reset your password. Please try again."
  }
}

export function getInvitationInspectErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't verify this invitation link. Please try again."
  }

  if (error.code === "CONFIG_ERROR") {
    return CONFIG_ERROR_MESSAGE
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.status === 429) {
    return "Too many verification attempts. Please wait a few minutes and try again."
  }

  switch (error.code) {
    case "INVITATION_EXPIRED":
      return "This invitation link has expired. Ask an institute administrator to send a new invitation."
    case "INVITATION_REVOKED":
      return "This invitation was revoked by an institute administrator."
    case "INVITATION_ALREADY_ACCEPTED":
      return "This invitation has already been accepted. Sign in to access the institute."
    case "INVITATION_NO_LONGER_ELIGIBLE":
      return "This member is no longer eligible to accept the invitation."
    case "MEMBER_ALREADY_LINKED":
      return "This member profile is already linked to a CRM account."
    case "INVALID_INVITATION_TOKEN":
    case "INVITATION_NOT_FOUND":
    case "VALIDATION_ERROR":
      return "This invitation link is invalid or incomplete."
    default:
      return error.message || "Couldn't verify this invitation link."
  }
}

export function getInvitationAcceptErrorMessage(error: unknown): string {
  if (!(error instanceof HttpError)) {
    return "Couldn't accept this invitation. Please try again."
  }

  if (error.code === "CONFIG_ERROR") {
    return CONFIG_ERROR_MESSAGE
  }

  if (error.status === null) {
    return "Unable to reach the server. Check your connection and try again."
  }

  if (error.status === 429) {
    return "Too many attempts. Please wait a few minutes and try again."
  }

  switch (error.code) {
    case "INVITATION_EXPIRED":
      return "This invitation link has expired. Ask an institute administrator to send a new invitation."
    case "INVITATION_REVOKED":
      return "This invitation was revoked by an institute administrator."
    case "INVITATION_ALREADY_ACCEPTED":
      return "This invitation has already been accepted."
    case "INVALID_INVITATION_TOKEN":
    case "INVITATION_NOT_FOUND":
      return "This invitation link is invalid or has already been used."
    case "INVITATION_NO_LONGER_ELIGIBLE":
      return "This member is no longer eligible to accept the invitation."
    case "MEMBER_ALREADY_LINKED":
      return "This member is already linked to another account."
    case "AUTH_ALREADY_MEMBER":
      return "Your account is already a member of this institute."
    case "ACCOUNT_EXISTS_LOGIN_REQUIRED":
      return "An account with this email already exists. Sign in with that account to accept the invitation."
    case "INVITATION_EMAIL_MISMATCH":
      return "You are signed in with a different email than the one invited. Sign out and sign in with the invited email address."
    case "IDENTIFIER_NOT_VERIFIED":
      return "Your account email must be verified before accepting this invitation."
    case "ACCOUNT_DISABLED":
      return "Your authentication account has been disabled."
    case "VALIDATION_ERROR":
      return (
        error.message || "Please check your details and try again."
      )
    default:
      return error.message || "Couldn't accept this invitation. Please try again."
  }
}
