# Communication Usage & Credit Accounting API

## Institute accounting reads

These routes require institute authentication and `communication.accounting.read`. They only expose production-scope accounting records and cannot create balances, reservations, adjustments, or purchases.

| Method and path | Contract |
| --- | --- |
| `GET /v1/institutes/:instituteId/communication/usage` | Optional `channel=email|sms|whatsapp`, `from`, `to`, `limit` (1–100), and `offset`. Returns period timezone and boundary snapshots with `period_type`, allowance limit, reserved units, and consumed units. `period_type` is `calendar_month` or `trial_period`. |
| `GET /v1/institutes/:instituteId/communication/credits/balance` | Returns ledger-derived available and reserved INR micro-paise as decimal strings plus reconciliation status. |
| `GET /v1/institutes/:instituteId/communication/credits/ledger` | Optional transaction type/date filters and pagination. Monetary values are decimal strings. Entries are immutable. |

## Cost estimate

`POST /v1/institutes/:instituteId/communication/cost-estimate` remains read-only. It includes current allowance reserved/consumed/remaining counters and derived available prepaid credit. The estimate separates gross managed-provider price from expected cost after allowance and indicates the amount covered by available credit. It creates no period, reservation, ledger entry, or provider request.

## Accounting semantics

- Paid monthly allowances use institute calendar-month periods resolved by IANA timezone. The 30-day trial email allowance uses one `trial_period` keyed to the effective subscription ID; crossing month/year boundaries or changing institute timezone does not reset its 100-recipient trial-wide allowance. Historical boundaries and timezone snapshots remain immutable.
- Allowances are separate by external channel; allowance use precedes prepaid credits. An absent allowance feature resolves to zero; enabled null limit means unlimited.
- Paid included email units are 500 / 1,000 / 2,000 recipients per calendar month for Starter / Growth / Professional. Trial includes 100 email recipients total. SMS and WhatsApp have zero included units in all offers; channel entitlement and any eligible prepaid-credit behavior remain separate.
- Managed-provider sends consume included allowance first, then eligible prepaid credits. Institute-owned provider sends consume neither managed allowance nor credits. Allowance units are `email_recipient` (trial feature unit `email_recipients`), `sms_segment`, and `whatsapp_message`.
- Credit balances are sums of immutable ledger deltas under institute-level database locks. One rupee equals `100000000` micro-paise.
- Provider status is not billing evidence. Settlement requires explicit billable evidence; unknown outcomes retain holds. Current normalized Meta evidence can identify `billable`, while Resend and MSG91 evidence does not yet authorize automatic settlement.
- Test funding and test delivery reservations use a separate `is_test` ledger/period scope. COM-BE-18 implements server-created Razorpay purchase records, webhook/checkout verification and idempotent funding, but the purchase and accounting workflows still need clean isolated PostgreSQL verification.
- Real dispatch and live payment processing remain disabled. COM-BE-17's batch reservation RPC is not wired into delivery generation.
- Reservation failures include `409 COMMUNICATION_CREDITS_INSUFFICIENT` when allowance plus available prepaid credits cannot cover the complete request. `409 COMMUNICATION_ALLOWANCE_POLICY_CHANGE_UNRESOLVED` indicates an allowance, subscription, or timezone transition policy conflict; no delivery reservation is created.
- In-app notifications and in-app communication are zero-credit and do not consume external channel allowance or prepaid communication credits. COM-BE-37 delivery generation is not connected to authoritative price resolution, reservation, settlement or release; estimates are not charges and external delivery is not operational.
