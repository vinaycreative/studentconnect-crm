/**
 * TEMPORARY in-memory stand-in for untouched activation/registration features.
 *
 * Authentication (`login`, `refresh`, `me`, `logout`) uses the real backend API
 * exclusively. Delete this file once registration and activation are integrated.
 */
import { HttpError } from "@/lib/http"

import { normalizeIdentifier } from "./schema"
import type {
  ActivateAccountRequest,
  ActivateAccountResponse,
  ActivationInfo,
  AuthErrorCode,
  RegisterInstituteRequest,
  RegisterInstituteResponse,
  ResendActivationResponse,
} from "./types"

type MockUser = {
  email: string
  mobile: string | null
  password: string | null
  activated: boolean
}

type MockToken = {
  email: string
  status: "valid" | "expired"
}

const users: MockUser[] = []
const tokens: Record<string, MockToken> = {}

const NETWORK_DELAY_MS = 400

function delay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, NETWORK_DELAY_MS))
}

function fail(status: number, code: AuthErrorCode, message: string): never {
  throw new HttpError(message, { status, code })
}

function findUserByEmail(email: string): MockUser | undefined {
  return users.find((user) => user.email === email)
}

export async function mockGetActivationInfo(
  token: string
): Promise<ActivationInfo> {
  await delay()

  const entry = tokens[token]
  if (!entry) {
    return { status: "invalid", email: null }
  }

  const user = findUserByEmail(entry.email)
  if (user?.activated) {
    return { status: "activated", email: entry.email }
  }

  return { status: entry.status, email: entry.email }
}

export async function mockActivateAccount(
  request: ActivateAccountRequest
): Promise<ActivateAccountResponse> {
  await delay()

  const entry = tokens[request.token]
  const user = entry ? findUserByEmail(entry.email) : undefined

  if (!entry || !user) {
    fail(400, "ACTIVATION_LINK_INVALID", "This activation link is invalid.")
  }
  if (user.activated) {
    fail(
      409,
      "ACCOUNT_ALREADY_ACTIVATED",
      "This account has already been activated."
    )
  }
  if (entry.status === "expired") {
    fail(410, "ACTIVATION_LINK_EXPIRED", "This activation link has expired.")
  }

  user.password = request.password
  user.activated = true
  return { email: user.email }
}

export async function mockResendActivation(
  token: string
): Promise<ResendActivationResponse> {
  await delay()

  const entry = tokens[token]
  if (!entry) {
    fail(400, "ACTIVATION_LINK_INVALID", "This activation link is invalid.")
  }

  return { email: entry.email }
}

export async function mockRegisterInstitute(
  request: RegisterInstituteRequest
): Promise<RegisterInstituteResponse> {
  await delay()

  const email = request.email.trim().toLowerCase()
  const mobile = normalizeIdentifier(request.mobile)

  if (findUserByEmail(email)) {
    fail(
      409,
      "EMAIL_ALREADY_REGISTERED",
      "An account with this email already exists. Sign in instead, or use a different email."
    )
  }
  if (users.some((user) => user.mobile === mobile)) {
    fail(
      409,
      "MOBILE_ALREADY_REGISTERED",
      "This mobile number is already registered with another institute."
    )
  }

  users.push({
    email,
    mobile,
    password: null,
    activated: false,
  })
  return { email }
}
