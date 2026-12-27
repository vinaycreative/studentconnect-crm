import assert from "node:assert/strict"
import test from "node:test"

import { http } from "@/lib/http"

import {
  cancelDelivery,
  getDeliveryDetail,
  listDeliveries,
  listDeliveryAttempts,
  listDeliveryEvents,
  reconcileDelivery,
  retryDelivery,
} from "./deliveries.api"
import {
  canCancelDelivery,
  canReconcileDelivery,
  canRetryDelivery,
  getDeliveryStatusMeta,
  isPermanentDeliveryFailure,
} from "./deliveries.utils"

const INSTITUTE_ID = "11111111-1111-4111-8111-111111111111"
const DELIVERY_ID = "22222222-2222-4222-8222-222222222222"

const SAMPLE_DELIVERY = {
  id: DELIVERY_ID,
  institute_id: INSTITUTE_ID,
  recipient_type: "student" as const,
  channel: "sms" as const,
  destination_masked: "******4821",
  provider: "msg91",
  provider_ownership_model: "managed" as const,
  status: "failed" as const,
  last_error_code: "TEMPORARY_PROVIDER_FAILURE",
  attempt_count: 1,
  max_attempts: 3,
  is_simulated: true,
  created_at: "2026-12-27T05:00:00.000Z",
  updated_at: "2026-12-27T05:01:00.000Z",
}

test("delivery status semantics and lifecycle guards", () => {
  assert.equal(getDeliveryStatusMeta("provider_accepted").label, "Provider accepted")
  assert.equal(getDeliveryStatusMeta("uncertain").label, "Unknown outcome")
  assert.equal(canRetryDelivery({ status: "failed", last_error_code: "TEMP" }), true)
  assert.equal(
    canRetryDelivery({ status: "failed", last_error_code: "CONSENT_REVOKED" }),
    false
  )
  assert.equal(canRetryDelivery({ status: "uncertain" }), false)
  assert.equal(canReconcileDelivery({ status: "uncertain" }), true)
  assert.equal(canReconcileDelivery({ status: "failed" }), false)
  assert.equal(canCancelDelivery({ status: "queued" }), true)
  assert.equal(canCancelDelivery({ status: "provider_accepted" }), false)
  assert.equal(isPermanentDeliveryFailure("INVALID_DESTINATION"), true)
  assert.equal(isPermanentDeliveryFailure("TIMEOUT"), false)
})

test("delivery APIs call exact endpoints and validate reconciliation reason", async () => {
  const originalGet = http.get
  const originalPost = http.post
  const visited: string[] = []

  http.get = (async (url: string) => {
    visited.push(`GET ${url}`)
    if (url.endsWith("/deliveries")) {
      return {
        data: {
          data: {
            deliveries: [SAMPLE_DELIVERY],
            total: 1,
            limit: 20,
            offset: 0,
          },
        },
      }
    }
    if (url.endsWith("/attempts")) {
      return { data: { data: { attempts: [] } } }
    }
    if (url.endsWith("/events")) {
      return { data: { data: { events: [] } } }
    }
    return { data: { data: SAMPLE_DELIVERY } }
  }) as typeof http.get

  http.post = (async (url: string) => {
    visited.push(`POST ${url}`)
    if (url.endsWith("/reconcile")) {
      return {
        data: {
          data: {
            delivery_id: DELIVERY_ID,
            queued_provider_events: 1,
            status: "reconciliation_requested",
          },
        },
      }
    }
    return { data: { data: { ok: true } } }
  }) as typeof http.post

  try {
    await listDeliveries(INSTITUTE_ID, { status: "failed" })
    await getDeliveryDetail(INSTITUTE_ID, DELIVERY_ID)
    await listDeliveryAttempts(INSTITUTE_ID, DELIVERY_ID)
    await listDeliveryEvents(INSTITUTE_ID, DELIVERY_ID)
    await retryDelivery(INSTITUTE_ID, DELIVERY_ID)
    await reconcileDelivery(INSTITUTE_ID, DELIVERY_ID, {
      reason: "Provider timed out during callback processing",
    })
    await cancelDelivery(INSTITUTE_ID, DELIVERY_ID, { reason: "No longer needed" })

    assert.deepEqual(visited, [
      `GET /institutes/${INSTITUTE_ID}/communication/deliveries`,
      `GET /institutes/${INSTITUTE_ID}/communication/deliveries/${DELIVERY_ID}`,
      `GET /institutes/${INSTITUTE_ID}/communication/deliveries/${DELIVERY_ID}/attempts`,
      `GET /institutes/${INSTITUTE_ID}/communication/deliveries/${DELIVERY_ID}/events`,
      `POST /institutes/${INSTITUTE_ID}/communication/deliveries/${DELIVERY_ID}/retry`,
      `POST /institutes/${INSTITUTE_ID}/communication/deliveries/${DELIVERY_ID}/reconcile`,
      `POST /institutes/${INSTITUTE_ID}/communication/deliveries/${DELIVERY_ID}/cancel`,
    ])

    await assert.rejects(() =>
      reconcileDelivery(INSTITUTE_ID, DELIVERY_ID, { reason: "short" })
    )
    await assert.rejects(() => getDeliveryDetail(INSTITUTE_ID, "bad-uuid"))
  } finally {
    http.get = originalGet
    http.post = originalPost
  }
})
