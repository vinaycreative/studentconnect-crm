import axios, { type AxiosError } from "axios"

import { env } from "@/lib/env"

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
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
})

export function normalizeHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) {
    return error
  }

  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>
    const status = axiosError.response?.status ?? null
    const payload = axiosError.response?.data
    const message =
      (payload && typeof payload === "object" && (payload.message || payload.error)) ||
      axiosError.message ||
      "Request failed"

    return new HttpError(message, {
      status,
      code: axiosError.code,
      data: payload,
    })
  }

  if (error instanceof Error) {
    return new HttpError(error.message)
  }

  return new HttpError("An unexpected error occurred")
}

http.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(normalizeHttpError(error))
)
