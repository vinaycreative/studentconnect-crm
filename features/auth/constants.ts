/**
 * Routes the auth screens link or redirect to.
 * `instituteSetup` is a separate feature not yet built.
 */
export const AUTH_ROUTES = {
  login: "/",
  activate: "/activate",
  activateAccount: "/activate-account",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  registerInstitute: "/register",
  instituteSetup: "/institute-setup",
  home: "/dashboard",
} as const

/** Protected CRM route prefixes guarded by Next.js proxy and AuthGuard. */
export const PROTECTED_CRM_PREFIXES = [
  "/dashboard",
  "/enquiries",
  "/students",
  "/courses",
  "/subjects",
  "/batches",
  "/sessions",
  "/classrooms",
  "/professors",
  "/professor-assignments",
  "/members",
  "/staff",
  "/roles",
  "/fees",
  "/communication",
  "/branches",
  "/settings",
] as const

/**
 * Non-credential boolean cookie used solely as a routing hint for `proxy.ts`
 * (the HttpOnly refresh cookie is scoped to `/v1/auth/institute` and is not
 * sent on page requests). Never stores tokens or PII.
 */
export const AUTH_HINT_COOKIE_NAME = "sc_auth_hint"

/** Query flag the activation page adds when it redirects to login. */
export const ACTIVATED_QUERY_FLAG = "activated"

/** Query flag the reset-password page adds when routing to login. */
export const PASSWORD_RESET_QUERY_FLAG = "reset"

/** Seconds the success state waits before redirecting after activation or password reset. */
export const ACTIVATION_REDIRECT_SECONDS = 5

/** Default cooldown in seconds after requesting a resend activation email. */
export const RESEND_ACTIVATION_COOLDOWN_SECONDS = 60
