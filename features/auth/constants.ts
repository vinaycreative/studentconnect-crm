/**
 * Routes the auth screens link or redirect to.
 * `forgotPassword`, `registerInstitute` and `instituteSetup` are separate
 * features that do not exist yet; their paths are placeholders.
 */
export const AUTH_ROUTES = {
  login: "/",
  activateAccount: "/activate-account",
  forgotPassword: "/forgot-password",
  registerInstitute: "/register",
  instituteSetup: "/institute-setup",
  home: "/dashboard",
} as const

/** Query flag the activation page adds when it redirects to login. */
export const ACTIVATED_QUERY_FLAG = "activated"

/** Seconds the success state waits before redirecting to login. */
export const ACTIVATION_REDIRECT_SECONDS = 5
