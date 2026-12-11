import axios, {
  AxiosHeaders,
  type AxiosError,
  type InternalAxiosRequestConfig,
} from "axios"

import { env } from "@/lib/env"

declare module "axios" {
  export interface AxiosRequestConfig {
    /** Skip attaching the Bearer token (used for public auth endpoints). */
    skipAuth?: boolean
    /** Skip automatic single-flight token refresh on 401 responses. */
    skipAuthRefresh?: boolean
    /**
     * Controls multi-tenant institute context enforcement:
     * - `true` (default for authenticated requests): requires an active,
     *   non-transitioning institute, attaches `X-Institute-Id`, and binds
     *   the request to the current institute epoch/AbortSignal.
     * - `false`: opts out (used for global auth, discovery, and switch endpoints).
     */
    instituteScoped?: boolean
    /** Optional explicit institute UUID expected by this request. */
    instituteId?: string
    /** Internal retry marker to guarantee at most one replay after refresh. */
    _retry?: boolean
    /** Internal institute epoch captured when the request was dispatched. */
    _instituteEpoch?: number
    /** Internal institute UUID captured when the request was dispatched. */
    _instituteId?: string
  }
}

export type HttpAuthHandlers = {
  getAccessToken: () => string | null
  refreshAccessToken: () => Promise<string | null>
}

export type HttpInstituteHandlers = {
  getActiveInstituteId: () => string | null
  isTransitioning: () => boolean
  getInstituteEpoch: () => number
  getRequestSignal: () => AbortSignal | undefined
}

let authHandlers: HttpAuthHandlers | null = null
let instituteHandlers: HttpInstituteHandlers | null = null

export function configureHttpAuth(handlers: HttpAuthHandlers | null): void {
  authHandlers = handlers
}

export function configureHttpInstitute(
  handlers: HttpInstituteHandlers | null
): void {
  instituteHandlers = handlers
}

export function isRequestCanceledError(error: unknown): boolean {
  return (
    axios.isCancel(error) ||
    (typeof DOMException !== "undefined" &&
      error instanceof DOMException &&
      error.name === "AbortError")
  )
}

export class HttpError extends Error {
  readonly status: number | null
  readonly code?: string
  readonly data?: unknown

  constructor(
    message: string,
    options: { status?: number | null; code?: string; data?: unknown } = {}
  ) {
    super(message)
    this.name = "HttpError"
    this.status = options.status ?? null
    this.code = options.code
    this.data = options.data
  }
}

export const http = axios.create({
  baseURL: env.NEXT_PUBLIC_API_BASE_URL,
  timeout: 15_000,
  withCredentials: true,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
})

function extractApiError(payload: unknown): { code?: string; message?: string } {
  if (!payload || typeof payload !== "object") {
    return {}
  }

  const record = payload as Record<string, unknown>

  if (record.error && typeof record.error === "object") {
    const nested = record.error as Record<string, unknown>
    return {
      code: typeof nested.code === "string" ? nested.code : undefined,
      message: typeof nested.message === "string" ? nested.message : undefined,
    }
  }

  return {
    code: typeof record.code === "string" ? record.code : undefined,
    message:
      typeof record.message === "string"
        ? record.message
        : typeof record.error === "string"
          ? record.error
          : undefined,
  }
}

export function normalizeHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) {
    return error
  }

  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError
    const status = axiosError.response?.status ?? null
    const payload = axiosError.response?.data
    const extracted = extractApiError(payload)
    const message =
      extracted.message ||
      axiosError.message ||
      "Request failed"

    return new HttpError(message, {
      status,
      code: extracted.code ?? axiosError.code,
      data: payload,
    })
  }

  if (error instanceof Error) {
    return new HttpError(error.message)
  }

  return new HttpError("An unexpected error occurred")
}

const INSTITUTE_ROUTE_UUID_PATTERN =
  /\/institutes\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|\?|$)/i

function extractInstituteIdFromUrl(url?: string): string | null {
  if (!url) {
    return null
  }
  const match = INSTITUTE_ROUTE_UUID_PATTERN.exec(url)
  return match?.[1] ?? null
}

function combineAbortSignals(
  existing?: InternalAxiosRequestConfig["signal"],
  instituteSignal?: AbortSignal
): InternalAxiosRequestConfig["signal"] {
  if (!instituteSignal) {
    return existing
  }
  if (!existing) {
    return instituteSignal
  }
  if (
    typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.any === "function" &&
    existing instanceof AbortSignal
  ) {
    return AbortSignal.any([existing, instituteSignal])
  }

  const controller = new AbortController()
  const abortFrom = (source: AbortSignal) => {
    if (!controller.signal.aborted) {
      controller.abort(source.reason)
    }
  }

  if (instituteSignal.aborted) {
    abortFrom(instituteSignal)
    return controller.signal
  }
  instituteSignal.addEventListener("abort", () => abortFrom(instituteSignal), {
    once: true,
  })

  if (existing instanceof AbortSignal) {
    if (existing.aborted) {
      abortFrom(existing)
      return controller.signal
    }
    existing.addEventListener("abort", () => abortFrom(existing), {
      once: true,
    })
  }

  return controller.signal
}

function isStaleInstituteContext(config?: InternalAxiosRequestConfig): boolean {
  if (!config || config._instituteEpoch === undefined || !instituteHandlers) {
    return false
  }
  return (
    instituteHandlers.getInstituteEpoch() !== config._instituteEpoch ||
    instituteHandlers.getActiveInstituteId() !== config._instituteId ||
    instituteHandlers.isTransitioning()
  )
}

function setAuthorizationHeader(
  config: InternalAxiosRequestConfig,
  token: string
): void {
  const headers = AxiosHeaders.from(config.headers)
  headers.set("Authorization", `Bearer ${token}`)
  config.headers = headers
}

http.interceptors.request.use((config) => {
  const headers = AxiosHeaders.from(config.headers)

  if (!config.skipAuth && authHandlers) {
    if (!headers.has("Authorization")) {
      const token = authHandlers.getAccessToken()
      if (token) {
        headers.set("Authorization", `Bearer ${token}`)
      }
    }
  }

  const handlers = instituteHandlers
  const shouldEnforceInstitute =
    !config.skipAuth && config.instituteScoped !== false && handlers !== null

  if (!shouldEnforceInstitute || !handlers) {
    // Prevent stale X-Institute-Id headers on auth, discovery, or switch requests.
    headers.delete("X-Institute-Id")
    config.headers = headers
    return config
  }

  if (config._retry && isStaleInstituteContext(config)) {
    return Promise.reject(
      new axios.CanceledError("Stale retry from previous institute context discarded")
    )
  }

  if (handlers.isTransitioning()) {
    return Promise.reject(
      new HttpError("Institute context is transitioning. Request blocked.", {
        code: "INSTITUTE_CONTEXT_TRANSITIONING",
      })
    )
  }

  const activeInstituteId = handlers.getActiveInstituteId()
  if (!activeInstituteId) {
    return Promise.reject(
      new HttpError(
        "An active institute must be selected before loading institute data.",
        { code: "INSTITUTE_CONTEXT_MISSING" }
      )
    )
  }

  const expectedInstituteId =
    config.instituteId ?? extractInstituteIdFromUrl(config.url)
  if (expectedInstituteId && expectedInstituteId !== activeInstituteId) {
    return Promise.reject(
      new HttpError("Request institute UUID does not match active institute.", {
        code: "INSTITUTE_CONTEXT_MISMATCH",
      })
    )
  }

  headers.set("X-Institute-Id", activeInstituteId)
  config.headers = headers
  config._instituteEpoch = handlers.getInstituteEpoch()
  config._instituteId = activeInstituteId
  config.signal = combineAbortSignals(
    config.signal,
    handlers.getRequestSignal()
  )

  return config
})

http.interceptors.response.use(
  (response) => {
    const config = response.config as InternalAxiosRequestConfig
    if (isStaleInstituteContext(config)) {
      return Promise.reject(
        new axios.CanceledError("Discarded stale response from previous institute")
      )
    }
    return response
  },
  async (error: unknown) => {
    if (isRequestCanceledError(error)) {
      return Promise.reject(error)
    }

    if (axios.isAxiosError(error)) {
      const config = error.config as InternalAxiosRequestConfig | undefined
      const status = error.response?.status

      if (isStaleInstituteContext(config)) {
        return Promise.reject(
          new axios.CanceledError("Discarded stale error from previous institute")
        )
      }

      if (
        status === 401 &&
        config &&
        !config._retry &&
        !config.skipAuth &&
        !config.skipAuthRefresh &&
        authHandlers
      ) {
        config._retry = true
        try {
          const freshToken = await authHandlers.refreshAccessToken()
          if (isStaleInstituteContext(config)) {
            return Promise.reject(
              new axios.CanceledError(
                "Discarded stale retry from previous institute"
              )
            )
          }
          if (freshToken) {
            setAuthorizationHeader(config, freshToken)
            return http.request(config)
          }
        } catch (refreshError) {
          return Promise.reject(normalizeHttpError(refreshError))
        }
      }
    }

    return Promise.reject(normalizeHttpError(error))
  }
)
