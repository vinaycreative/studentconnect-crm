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
    /** Internal retry marker to guarantee at most one replay after refresh. */
    _retry?: boolean
  }
}

export type HttpAuthHandlers = {
  getAccessToken: () => string | null
  refreshAccessToken: () => Promise<string | null>
}

let authHandlers: HttpAuthHandlers | null = null

export function configureHttpAuth(handlers: HttpAuthHandlers | null): void {
  authHandlers = handlers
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

function setAuthorizationHeader(
  config: InternalAxiosRequestConfig,
  token: string
): void {
  const headers = AxiosHeaders.from(config.headers)
  headers.set("Authorization", `Bearer ${token}`)
  config.headers = headers
}

http.interceptors.request.use((config) => {
  if (!config.skipAuth && authHandlers) {
    const headers = AxiosHeaders.from(config.headers)
    if (!headers.has("Authorization")) {
      const token = authHandlers.getAccessToken()
      if (token) {
        headers.set("Authorization", `Bearer ${token}`)
        config.headers = headers
      }
    }
  }
  return config
})

http.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const config = error.config
      const status = error.response?.status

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
