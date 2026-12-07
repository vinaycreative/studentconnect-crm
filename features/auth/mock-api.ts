/**
 * TEMPORARY in-memory stand-in for the backend auth API.
 *
 * Used by `api.ts` while `NEXT_PUBLIC_API_BASE_URL` is not set. State lives
 * in memory and resets on a full page reload. Delete this file once the real
 * backend is connected.
 *
 * Demo data:
 *   Login     owner@demo-institute.in / Demo@1234
 *             9876543210 / Demo@1234      (verified mobile)
 *             9123456789 / Demo@1234      (unverified mobile → error)
 *   Activate  /activate-account?token=demo-valid
 *             /activate-account?token=demo-expired
 *             /activate-account?token=demo-activated
 *             any other or missing token → invalid link
 *   Register  owner@demo-institute.in or 9876543210 → already registered
 *             anything else → success ("activation email sent")
 */
import { HttpError } from "@/lib/http"

import { isMobileNumber, normalizeIdentifier } from "./schema"
import type {
  ActivateAccountRequest,
  ActivateAccountResponse,
  ActivationInfo,
  AuthErrorCode,
  LoginRequest,
  LoginResponse,
  RegisterInstituteRequest,
  RegisterInstituteResponse,
  ResendActivationResponse,
} from "./types"

type MockUser = {
  email: string
  mobile: string | null
  mobileVerified: boolean
  password: string | null
  activated: boolean
  instituteSetupDone: boolean
}

type MockToken = {
  email: string
  status: "valid" | "expired"
}

const users: MockUser[] = [
  {
    email: "owner@demo-institute.in",
    mobile: "9876543210",
    mobileVerified: true,
    password: "Demo@1234",
    activated: true,
    instituteSetupDone: true,
  },
  {
    email: "teacher@demo-institute.in",
    mobile: "9123456789",
    mobileVerified: false,
    password: "Demo@1234",
    activated: true,
    instituteSetupDone: true,
  },
  {
    email: "new-owner@demo-institute.in",
    mobile: null,
    mobileVerified: false,
    password: null,
    activated: false,
    instituteSetupDone: false,
  },
  {
    email: "late-owner@demo-institute.in",
    mobile: null,
    mobileVerified: false,
    password: null,
    activated: false,
    instituteSetupDone: false,
  },
]

const tokens: Record<string, MockToken> = {
  "demo-valid": { email: "new-owner@demo-institute.in", status: "valid" },
  "demo-expired": { email: "late-owner@demo-institute.in", status: "expired" },
  "demo-activated": { email: "owner@demo-institute.in", status: "valid" },
}

const NETWORK_DELAY_MS = 700

function delay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, NETWORK_DELAY_MS))
}

function fail(status: number, code: AuthErrorCode, message: string): never {
  throw new HttpError(message, { status, code })
}

function findUserByEmail(email: string): MockUser | undefined {
  return users.find((user) => user.email === email)
}

export async function mockLogin(request: LoginRequest): Promise<LoginResponse> {
  await delay()

  const identifier = normalizeIdentifier(request.identifier)
  const byMobile = isMobileNumber(request.identifier)
  const user = byMobile
    ? users.find((candidate) => candidate.mobile === identifier)
    : findUserByEmail(identifier)

  if (byMobile && user && !user.mobileVerified) {
    fail(
      403,
      "MOBILE_NOT_VERIFIED",
      "This mobile number isn't verified yet. Sign in with your email address instead."
    )
  }

  if (!user || user.password === null || user.password !== request.password) {
    fail(
      401,
      "INVALID_CREDENTIALS",
      "The email, mobile number or password you entered is incorrect."
    )
  }

  if (!user.activated) {
    fail(
      403,
      "ACCOUNT_NOT_ACTIVATED",
      "Your account isn't activated yet. Use the activation link sent to your email."
    )
  }

  return { requiresInstituteSetup: !user.instituteSetupDone }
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

  // A fresh link would be emailed; the old token stays expired.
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

  // The real backend creates the institute + owner and emails an activation
  // link; here we only remember the owner so a second attempt is rejected.
  users.push({
    email,
    mobile,
    mobileVerified: false,
    password: null,
    activated: false,
    instituteSetupDone: false,
  })
  return { email }
}
