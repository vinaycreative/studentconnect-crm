import assert from "node:assert/strict"
import { beforeEach, describe, it } from "node:test"

import { http } from "@/lib/http"

import {
  createCommunicationCreditPurchase,
  getCommunicationCreditBalance,
  getCommunicationCreditLedger,
  getCommunicationCreditPurchase,
  listCommunicationCreditPurchases,
  reconcileCommunicationCreditPurchase,
  verifyCommunicationCreditPurchase,
} from "./credits.api"
import {
  canReconcilePurchase,
  canResumePurchaseCheckout,
  formatPaiseInr,
  formatSignedMicroPaiseDelta,
  getCreditPurchaseErrorMessage,
  getCreditTransactionTypeLabel,
  getFundingStatusMeta,
  getLedgerEntryDirection,
  getPaymentStatusMeta,
  getPurchaseStatusMeta,
  isCheckoutOrderResponse,
  isPurchaseTerminal,
  isZeroMicroPaise,
  parseInrInputToMicroPaise,
} from "./credits.utils"

const INSTITUTE_ID = "11111111-1111-4111-8111-111111111111"
const ENTRY_ID = "22222222-2222-4222-8222-222222222222"
const PURCHASE_ID = "33333333-3333-4333-8333-333333333333"

describe("credits utils", () => {
  it("derives transaction direction strictly from backend deltas", () => {
    assert.deepEqual(
      getLedgerEntryDirection({
        amount_micro_paise: "100000000",
        available_balance_delta_micro_paise: "100000000",
        reserved_balance_delta_micro_paise: "0",
      }),
      { kind: "added", label: "Added", sign: "+", tone: "success" }
    )
    assert.deepEqual(
      getLedgerEntryDirection({
        amount_micro_paise: "20000000",
        available_balance_delta_micro_paise: "-20000000",
        reserved_balance_delta_micro_paise: "20000000",
      }),
      { kind: "held", label: "Held", sign: "", tone: "warning" }
    )
    assert.deepEqual(
      getLedgerEntryDirection({
        amount_micro_paise: "20000000",
        available_balance_delta_micro_paise: "20000000",
        reserved_balance_delta_micro_paise: "-20000000",
      }),
      { kind: "released", label: "Released", sign: "", tone: "neutral" }
    )
    assert.deepEqual(
      getLedgerEntryDirection({
        amount_micro_paise: "20000000",
        available_balance_delta_micro_paise: "0",
        reserved_balance_delta_micro_paise: "-20000000",
      }),
      { kind: "deducted", label: "Deducted", sign: "−", tone: "danger" }
    )
  })

  it("formats signed micro-paise deltas without hiding zero or displaying null as zero", () => {
    assert.equal(formatSignedMicroPaiseDelta("150000000"), "+₹1.50")
    assert.equal(formatSignedMicroPaiseDelta("-20000000"), "−₹0.20")
    assert.equal(formatSignedMicroPaiseDelta("0"), "₹0.00")
    assert.equal(formatSignedMicroPaiseDelta(null), "—")
    assert.equal(isZeroMicroPaise("0"), true)
    assert.equal(isZeroMicroPaise("1"), false)
    assert.equal(isZeroMicroPaise(null), false)
  })

  it("labels transaction types and separates payment vs funding statuses", () => {
    assert.equal(getCreditTransactionTypeLabel("reservation"), "Credit hold")
    assert.equal(getCreditTransactionTypeLabel("release"), "Hold released")
    assert.equal(getCreditTransactionTypeLabel("settlement"), "Communication charge")
    assert.equal(getPurchaseStatusMeta("reconciliation_required").label, "Needs reconciliation")
    assert.equal(getPaymentStatusMeta("authorized").label, "Authorized (uncaptured)")
    assert.equal(getFundingStatusMeta("not_funded").label, "Not credited")
    assert.equal(getFundingStatusMeta("funded").label, "Credited")
  })
})

describe("credits api", () => {
  let lastRequest: { url?: string; config?: Record<string, unknown> } = {}
  let mockResponse: unknown = {}

  beforeEach(() => {
    lastRequest = {}
    mockResponse = {}
    http.get = (async (url: string, config?: Record<string, unknown>) => {
      lastRequest = { url, config }
      return { data: mockResponse }
    }) as typeof http.get
  })

  it("rejects invalid institute UUIDs before transport", async () => {
    await assert.rejects(
      () => getCommunicationCreditBalance("bad-id"),
      /valid UUID/
    )
    await assert.rejects(
      () => getCommunicationCreditLedger("bad-id"),
      /valid UUID/
    )
    await assert.rejects(
      () => listCommunicationCreditPurchases("bad-id"),
      /valid UUID/
    )
    assert.equal(lastRequest.url, undefined)
  })

  it("fetches derived credit balance as exact micro-paise strings", async () => {
    mockResponse = {
      data: {
        currency: "INR",
        available_balance_micro_paise: "25000000000",
        reserved_balance_micro_paise: "500000000",
        outstanding_reservation_micro_paise: "500000000",
        accounting_consistent: true,
        checked_at: "2026-12-27T10:00:00.000Z",
      },
    }

    const result = await getCommunicationCreditBalance(INSTITUTE_ID)
    assert.equal(
      lastRequest.url,
      `/institutes/${INSTITUTE_ID}/communication/credits/balance`
    )
    assert.equal(result.available_balance_micro_paise, "25000000000")
    assert.equal(result.accounting_consistent, true)
  })

  it("fetches immutable credit ledger entries with pagination", async () => {
    mockResponse = {
      data: {
        entries: [
          {
            id: ENTRY_ID,
            transaction_type: "settlement",
            currency: "INR",
            amount_micro_paise: "20000000",
            available_balance_delta_micro_paise: "0",
            reserved_balance_delta_micro_paise: "-20000000",
            reservation_id: null,
            delivery_id: null,
            request_id: null,
            related_entry_id: null,
            reason: "WhatsApp utility charge",
            evidence_reference: null,
            created_at: "2026-12-27T10:05:00.000Z",
          },
        ],
        pagination: { limit: 25, offset: 0, total: 1 },
      },
    }

    const result = await getCommunicationCreditLedger(INSTITUTE_ID, {
      type: "settlement",
      limit: 25,
      offset: 0,
    })
    assert.equal(
      lastRequest.url,
      `/institutes/${INSTITUTE_ID}/communication/credits/ledger`
    )
    assert.equal(result.entries[0]?.transaction_type, "settlement")
    assert.equal(result.pagination.total, 1)
  })

  it("fetches read-only credit purchases envelope", async () => {
    mockResponse = {
      data: [
        {
          id: PURCHASE_ID,
          purchase_reference: "CP-2026-0001",
          requested_credit_micro_paise: "10000000000",
          tax_micro_paise: "1800000000",
          fee_micro_paise: "0",
          payable_micro_paise: "11800000000",
          currency: "INR",
          gateway_environment: "test",
          gateway_order_id: "order_123",
          gateway_payment_id: "pay_456",
          purchase_status: "paid",
          payment_status: "captured",
          funding_status: "funded",
          created_at: "2026-12-27T09:00:00.000Z",
          credit_funded_at: "2026-12-27T09:01:00.000Z",
        },
      ],
      limit: 25,
      offset: 0,
    }

    const result = await listCommunicationCreditPurchases(INSTITUTE_ID, {
      limit: 25,
      offset: 0,
    })
    assert.equal(
      lastRequest.url,
      `/institutes/${INSTITUTE_ID}/communication/credits/purchases`
    )
    assert.equal(result.data[0]?.purchase_reference, "CP-2026-0001")
    assert.equal(result.data[0]?.funding_status, "funded")
  })
})

describe("credit purchase utils (COM-FE-19)", () => {
  it("parses INR input to exact micro-paise strings with whole-paise precision", () => {
    assert.deepEqual(parseInrInputToMicroPaise("500"), {
      ok: true,
      microPaise: "50000000000",
      paise: 50000,
    })
    assert.deepEqual(parseInrInputToMicroPaise("1,000.50"), {
      ok: true,
      microPaise: "100050000000",
      paise: 100050,
    })
    assert.equal(parseInrInputToMicroPaise("").ok, false)
    assert.equal(parseInrInputToMicroPaise("0").ok, false)
    assert.equal(parseInrInputToMicroPaise("-10").ok, false)
    assert.equal(parseInrInputToMicroPaise("10.123").ok, false)
    assert.equal(parseInrInputToMicroPaise("abc").ok, false)
  })

  it("formats integer paise safely and distinguishes checkout vs pending responses", () => {
    assert.equal(formatPaiseInr(100000), "₹1000.00")
    assert.equal(formatPaiseInr(118050), "₹1180.50")
    assert.equal(formatPaiseInr(null), "—")
    assert.equal(
      isCheckoutOrderResponse({
        id: PURCHASE_ID,
        purchase_reference: "CP-1",
        razorpay_order_id: "order_123",
        razorpay_key_id: "rzp_test_123",
        amount: 100000,
        currency: "INR",
        credit_amount_micro_paise: "10000000000",
        purchase_status: "pending",
      }),
      true
    )
    assert.equal(
      isCheckoutOrderResponse({
        id: PURCHASE_ID,
        purchase_status: "reconciliation_required",
      }),
      false
    )
  })

  it("enforces purchase terminal, resume, and reconcile lifecycle guards", () => {
    assert.equal(
      isPurchaseTerminal({ purchase_status: "paid", funding_status: "funded" }),
      true
    )
    assert.equal(
      isPurchaseTerminal({
        purchase_status: "pending",
        funding_status: "not_funded",
      }),
      false
    )
    assert.equal(
      canResumePurchaseCheckout({
        purchase_status: "pending",
        funding_status: "not_funded",
        gateway_order_id: "order_1",
      }),
      true
    )
    assert.equal(
      canResumePurchaseCheckout({
        purchase_status: "paid",
        funding_status: "funded",
        gateway_order_id: "order_1",
      }),
      false
    )
    assert.equal(
      canReconcilePurchase({
        purchase_status: "financial_exception",
        funding_status: "not_funded",
      }),
      false
    )
    assert.match(
      getCreditPurchaseErrorMessage(
        { code: "CREDIT_PURCHASES_UNAVAILABLE" },
        "fallback"
      ),
      /not enabled/
    )
  })
})

describe("credit purchase api (COM-FE-19)", () => {
  let lastPost: {
    url?: string
    body?: unknown
    config?: Record<string, unknown>
  } = {}
  let lastGet: { url?: string; config?: Record<string, unknown> } = {}
  let mockResponse: unknown = {}

  beforeEach(() => {
    lastPost = {}
    lastGet = {}
    mockResponse = {}
    http.post = (async (
      url: string,
      body?: unknown,
      config?: Record<string, unknown>
    ) => {
      lastPost = { url, body, config }
      return { data: mockResponse }
    }) as typeof http.post
    http.get = (async (url: string, config?: Record<string, unknown>) => {
      lastGet = { url, config }
      return { data: mockResponse }
    }) as typeof http.get
  })

  it("creates purchase orders with Idempotency-Key header", async () => {
    mockResponse = {
      data: {
        id: PURCHASE_ID,
        purchase_reference: "CP-2026-0002",
        razorpay_order_id: "order_abc",
        razorpay_key_id: "rzp_test_abc",
        amount: 100000,
        currency: "INR",
        credit_amount_micro_paise: "100000000000",
        purchase_status: "pending",
      },
    }

    const result = await createCommunicationCreditPurchase(
      INSTITUTE_ID,
      { credit_amount_micro_paise: "100000000000" },
      "comm-credit-key-1"
    )
    assert.equal(
      lastPost.url,
      `/institutes/${INSTITUTE_ID}/communication/credits/purchases`
    )
    const headers = lastPost.config?.headers as Record<string, string>
    assert.equal(headers["Idempotency-Key"], "comm-credit-key-1")
    assert.equal(isCheckoutOrderResponse(result), true)
  })

  it("gets, verifies, and reconciles purchases using exact backend endpoints", async () => {
    const samplePurchase = {
      id: PURCHASE_ID,
      purchase_reference: "CP-2026-0002",
      requested_credit_micro_paise: "100000000000",
      tax_micro_paise: "0",
      fee_micro_paise: "0",
      payable_micro_paise: "100000000000",
      currency: "INR",
      gateway_environment: "test",
      gateway_order_id: "order_abc",
      gateway_payment_id: "pay_xyz",
      purchase_status: "paid",
      payment_status: "captured",
      funding_status: "funded",
      created_at: "2026-12-27T10:00:00.000Z",
      credit_funded_at: "2026-12-27T10:01:00.000Z",
    }

    mockResponse = { data: samplePurchase }
    const detail = await getCommunicationCreditPurchase(
      INSTITUTE_ID,
      PURCHASE_ID
    )
    assert.equal(
      lastGet.url,
      `/institutes/${INSTITUTE_ID}/communication/credits/purchases/${PURCHASE_ID}`
    )
    assert.equal(detail.id, PURCHASE_ID)

    const verified = await verifyCommunicationCreditPurchase(
      INSTITUTE_ID,
      PURCHASE_ID,
      {
        razorpay_payment_id: "pay_xyz123",
        razorpay_signature: "a".repeat(64),
      }
    )
    assert.equal(
      lastPost.url,
      `/institutes/${INSTITUTE_ID}/communication/credits/purchases/${PURCHASE_ID}/verify`
    )
    assert.equal(verified.funding_status, "funded")

    mockResponse = {
      data: {
        id: PURCHASE_ID,
        purchase_status: "reconciliation_required",
      },
    }
    const reconciled = await reconcileCommunicationCreditPurchase(
      INSTITUTE_ID,
      PURCHASE_ID
    )
    assert.equal(
      lastPost.url,
      `/institutes/${INSTITUTE_ID}/communication/credits/purchases/${PURCHASE_ID}/reconcile`
    )
    assert.equal(reconciled.purchase_status, "reconciliation_required")
  })
})
