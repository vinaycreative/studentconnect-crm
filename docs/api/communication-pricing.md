# Communication Pricing & Entitlements API

## Institute reads

Both routes require institute authentication, tenant context and `communication.requests.read`.

| Method and path | Contract |
| --- | --- |
| `GET /v1/institutes/:instituteId/communication/entitlements` | Returns the effective subscription/plan version, per-channel enabled and provider-ownership flags, configured monthly allowance limits, provider account availability and whether prepaid credits are eligible. Actual current counters and balances are available from the COM-BE-17 accounting APIs. |
| `GET /v1/institutes/:instituteId/communication/prices` | Requires `channel`, `category`, and `billable_unit`; accepts `destination_country` and `effective_at`. Resolves only the institute's configured provider and entitled ownership. Returns the managed selling price when available, never provider cost. Institute-owned provider results identify the institute as external billing responsibility and have no StudentConnect selling price. |

Communication channel features and allowances are derived from the institute’s effective subscription and plan. This document covers only the institute read contract.

## Cost estimate

See [`communication-requests.md`](communication-requests.md) for `POST /v1/institutes/:instituteId/communication/cost-estimate`. It uses authorized audience resolution, exact approved WhatsApp template categories and rendered SMS segment counts. It includes current allowance and prepaid balance estimates but does not reserve funds or enable external dispatch. See [`communication-accounting.md`](communication-accounting.md) for accounting APIs and precision.
