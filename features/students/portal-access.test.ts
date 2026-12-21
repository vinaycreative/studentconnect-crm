import assert from "node:assert/strict"
import test from "node:test"

import { HttpError } from "@/lib/http"

import { studentQueryKeys } from "./keys"
import {
  activateStudentPortalResponseSchema,
  getPortalAccessErrorMessage,
  portalAccessBasePath,
  regenerateStudentActivationResponseSchema,
  studentPasswordRecoveryResponseSchema,
  studentPortalAccessResponseSchema,
  updateStudentPortalRestrictionPayloadSchema,
} from "./portal-access"

const instituteId = "11111111-1111-4111-8111-111111111111"
const otherInstituteId = "22222222-2222-4222-8222-222222222222"
const studentId = "33333333-3333-4333-8333-333333333333"
const authId = "44444444-4444-4444-8444-444444444444"

test("portal access response parses both unlinked and linked accounts", () => {
  const unlinked = studentPortalAccessResponseSchema.parse({
    data: {
      id: studentId,
      auth_id: null,
      status: "active",
      student_auth: null,
    },
  })
  assert.equal(unlinked.data.student_auth, null)

  const linked = studentPortalAccessResponseSchema.parse({
    data: {
      id: studentId,
      auth_id: authId,
      status: "inactive",
      student_auth: {
        id: authId,
        login_code: "SC7A9E0123456789AB",
        email: "student@example.com",
        status: "active",
        email_verified_at: null,
        last_login_at: "2026-12-20T10:00:00.000Z",
      },
    },
  })
  assert.equal(linked.data.student_auth?.status, "active")
  assert.equal(linked.data.status, "inactive")
})

test("activation, regeneration, restriction, and recovery schemas match backend payloads", () => {
  const withToken = activateStudentPortalResponseSchema.parse({
    data: {
      account_status: "pending",
      login_code: "SC7A9E0123456789AB",
      activation_sent: false,
      activation_token: "token_value_1234567890",
    },
  })
  assert.equal(withToken.data.activation_token, "token_value_1234567890")

  const emailed = activateStudentPortalResponseSchema.parse({
    data: {
      account_status: "pending",
      login_code: "SC7A9E0123456789AB",
      activation_sent: true,
    },
  })
  assert.equal(emailed.data.activation_token, undefined)

  const regenerated = regenerateStudentActivationResponseSchema.parse({
    data: {
      sent: true,
      expires_at: "2026-12-21T10:00:00.000Z",
    },
  })
  assert.equal(regenerated.data.sent, true)

  assert.deepEqual(
    updateStudentPortalRestrictionPayloadSchema.parse({ restricted: true }),
    { restricted: true }
  )
  assert.throws(() =>
    updateStudentPortalRestrictionPayloadSchema.parse({
      restricted: true,
      extra: "nope",
    })
  )

  const recovery = studentPasswordRecoveryResponseSchema.parse({
    data: {
      credential: "recovery_token_1234567890",
      expires_at: "2026-12-20T11:00:00.000Z",
      single_use: true,
    },
  })
  assert.equal(recovery.data.single_use, true)
})

test("portal access error mapper explains key backend restrictions", () => {
  assert.match(
    getPortalAccessErrorMessage(
      new HttpError("blocked", {
        status: 409,
        code: "SHARED_IDENTITY_RECOVERY_BLOCKED",
      })
    ),
    /more than one institute/i
  )
  assert.match(
    getPortalAccessErrorMessage(
      new HttpError("email", {
        status: 409,
        code: "USE_EMAIL_RECOVERY",
      })
    ),
    /verified email/i
  )
  assert.match(
    getPortalAccessErrorMessage(
      new HttpError("denied", {
        status: 403,
        code: "PERMISSION_DENIED",
      })
    ),
    /student\.profiles\.manage/i
  )
  assert.match(
    getPortalAccessErrorMessage(
      new HttpError("An active subscription is required to perform this business operation", {
        status: 403,
        code: "SUBSCRIPTION_REQUIRED",
      })
    ),
    /subscription/i
  )
})

test("portal access uses canonical institute student route path", () => {
  const result = portalAccessBasePath(instituteId, studentId)
  assert.equal(result.institute, instituteId)
  assert.equal(result.path, `/institutes/${instituteId}/students/${studentId}/access`)
  assert.equal(result.path.includes("auth/student/manage"), false)
})

test("portal access query keys are isolated per institute and student", () => {
  const first = studentQueryKeys.portalAccess(instituteId, studentId)
  const second = studentQueryKeys.portalAccess(otherInstituteId, studentId)
  assert.notDeepEqual(first, second)
  assert.deepEqual(first.slice(0, 2), ["institute", instituteId])
})
