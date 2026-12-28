# CRM Communication API Overview

This is the CRM-facing entry point for the institute communication API contracts in this directory. Detailed route payloads, response shapes, filters and validation rules remain in linked endpoint documents. The verified COM-BE-26–37 refinements and COM-FE handoff are summarized in [communication-refinement-handoff.md](communication-refinement-handoff.md).

## Scope and source

This index covers institute-authenticated CRM APIs under `/v1/institutes/:instituteId`. It excludes platform administration and Student Portal APIs. Provider callbacks are documented only where they are part of a CRM initiated workflow; the CRM does not call provider webhook endpoints.

The original API contracts began with COM-BE-01–25; this reference also reflects current COM-BE-26–37 backend source inspection. The requested COM-BE-38 final verification report/release gate was not found in the available backend checkout. COM-BE-37 is recorded partial: paid-delivery reservation, settlement/release and dispatch integration remain unwired. API documentation availability does not mean real delivery or production readiness.

## Contract map

| CRM capability | Institute API group | Contract reference |
|---|---|---|
| CRM in-app notification inbox and automatic event notices | `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `POST /notifications/read`, `POST /notifications/read-all`; automatic domain notices are backend-produced | [crm-notifications.md](crm-notifications.md), [communication-refinement-handoff.md](communication-refinement-handoff.md) |
| Announcement audience preview and lifecycle | `POST /communication/audience-preview`; `/announcements` collection, detail and draft/lifecycle actions | [announcements.md](announcements.md) |
| Manual individual/bulk communication | `POST /communication/preview`, `/communication/cost-estimate`, `/communication/requests`; request detail, recipients, cancel and reschedule | [communication-requests.md](communication-requests.md) |
| Scheduling and automated reminders | scheduled request fields/actions, announcement schedules, settings-backed reminder policies | [communication-scheduling.md](communication-scheduling.md), [communication-settings-consent.md](communication-settings-consent.md) |
| Channel/settings/event policies | `GET/PATCH /communication/settings`, `GET/PATCH /communication/events`, `GET/PUT /communication/reminders` | [communication-settings-consent.md](communication-settings-consent.md) |
| Provider selection/configuration | supported and managed provider reads, institute-owned provider CRUD, select/validate/activate/disable | [communication-providers.md](communication-providers.md) |
| Sender identity and defaults | available/list/detail, create/update, simulated verification, activate/disable, defaults | [communication-senders.md](communication-senders.md) |
| Templates and approval state | variables, list/detail/customize, preview, versions, activate/archive/restore, approval records and simulated outcomes | [communication-templates.md](communication-templates.md) |
| Delivery monitoring | delivery list/detail/attempts/events, retry/cancel/reconcile | [communication-deliveries.md](communication-deliveries.md) |
| Pricing and subscription capabilities | effective channel entitlements and configured price lookup | [communication-pricing.md](communication-pricing.md) |
| Allowance, usage and prepaid credits | usage periods, derived balance, immutable ledger, cost estimate | [communication-accounting.md](communication-accounting.md) |
| Credit purchase | Razorpay order creation, purchase reads, checkout verification and bounded reconciliation | [communication-credit-purchases.md](communication-credit-purchases.md) |
| Provider/channel behavior | email, SMS and WhatsApp adapter behavior and current limitations | [communication-email.md](communication-email.md), [communication-sms.md](communication-sms.md), [communication-whatsapp.md](communication-whatsapp.md) |

All route groups use JSON `{ data: ... }` envelopes unless documented otherwise. Endpoint-specific pagination/filtering, statuses and error codes are defined in their contract documents. Institute API auth uses the institute bearer token, active membership/context and the permission named by each route. The institute route UUID, token context, and optional `X-Institute-Id` must agree. Shared request and error conventions are in this [API reference](README.md).

## Access and subscription rules

- Notifications are self-scoped to the authenticated CRM member and do not expose a public create endpoint.
- Announcement reads, writes and publication use `communication.announcements.read`, `.manage` and `.publish` respectively.
- Manual requests and audience/cost preview use `communication.requests.read`; submissions and scheduled request lifecycle mutations use `communication.requests.send`.
- Settings, provider/sender, template, delivery, accounting, consent and purchase route permissions are documented in their linked references. UI visibility must use the same current institute authorization context; backend authorization remains authoritative.
- Communication channels depend on effective subscription features and provider ownership. `GET .../communication/entitlements` is the source for channel enablement, provider ownership, allowances and prepaid credit eligibility. Do not infer these from plan labels or static frontend configuration.
- Institute-owned providers place external provider billing/configuration responsibility with the institute. StudentConnect-managed provider selling price and channel allowances are distinct from provider cost.

## Manual request flow

The supported contract sequence is:

1. Read settings, entitlements, available providers/senders, templates and (when relevant) pricing/usage.
2. Resolve audience with `POST /communication/preview` and estimate using `POST /communication/cost-estimate`. Preview and estimates are informational; they do not reserve recipients, allowance or credit.
3. Submit with an idempotency key using `POST /communication/requests`; `scheduled_at` may defer execution to a future timestamp.
4. Read request and recipient status and delivery details through the request and delivery APIs.

External channels are currently suppressed by fail-closed consent/provider/billing policy and a delivery execution guard. In-app is the implemented manual communication path. Provider acceptance is not delivered; `uncertain` delivery must not be shown as failed or blindly retried. See request and delivery references for complete statuses and allowed transitions.

## Announcements and automation

Announcements use a separate lifecycle and audience preview contract. Supported lifecycle states include `draft`, `scheduled`, `published`, `withdrawn` and `archived`. Draft create/update/delete, schedule/cancel, publish, withdraw, correction and archive are separate backend operations with their own permissions and revision/idempotency constraints.

Automation is not a general-purpose visual workflow/rules API. CRM can configure supported communication event and reminder policies, while the backend scheduler and domain producers determine execution. Scheduler and delivery workers are disabled by default. Implemented domain event coverage is partial: enquiry/admission/batch, selected fee and academic events, website publication, and verified purchase owner notices have task-specific limitations. See [communication-scheduling.md](communication-scheduling.md) for the API/runtime boundary; CRM must not expose unsupported trigger types as configurable.

## Local simulation and provider readiness

- Provider API state distinguishes draft/validated/verified/active/disabled/invalid; sender verification and activation are separate. A simulated result is explicitly marked simulated and is not production readiness.
- The delivery worker is configured for simulated execution only. Local simulated deliveries create no external message. Do not add frontend mock delivery results; render backend API state and simulation indicators.
- Backend runtime configuration is managed in backend environment files/config, including `COMMUNICATION_SIMULATED_PROVIDERS_ENABLED`, delivery/scheduler worker enablement, `COMMUNICATION_CREDENTIAL_*`, and provider settings. These are not CRM environment variables and must never be placed in `NEXT_PUBLIC_*` variables.
- Resend is the intended platform-managed initial real email provider, but real external dispatch remains disabled. Provider/domain credentials and production readiness are backend operational concerns; no provider send is a CRM verification step.
- Razorpay purchases are server-created and verified against authoritative captured payment state. Frontend checkout can only be offered when the backend returns an enabled purchase capability/order. Test/live configuration is backend-only. Preserve integer paise for Razorpay checkout and decimal-string micro-paise for communication accounting.

## Confirmed limits and documentation boundaries

- COM-BE-17 allowance/credit reservation and settlement is not connected to delivery generation. Cost estimates are not final charges and no paid external dispatch should be represented as ready.
- Resend and MSG91 evidence does not currently authorize automatic settlement; ambiguous delivery outcomes retain holds.
- Provider remote verification and remote template approval synchronization are unavailable; simulated approval remains simulation only. WhatsApp provider template component/media mapping is incomplete.
- Consent and recipient eligibility fail closed for external channels while the required external policy is pending. Student self-service consent writes are outside this CRM API set; CRM staff consent routes are documented in [communication-settings-consent.md](communication-settings-consent.md).
- Scheduled manual requests/announcements have route contracts, but scheduler runtime is disabled by default. Domain reminder event coverage remains incomplete.
- The CRM can reuse its existing student, enquiry, admission, batch, fee, academic and website pages for entry points, but no specialized contextual send endpoint is documented. Use the centralized generic request/audience APIs and their authorization/eligibility rules.
- Automated in-app operational notices come from backend outbox consumers. COM-BE-19–22 document supported event producers and omissions; no frontend API creates these notifications.

## COM-BE event integration scope

Backend producers currently cover selected events: enquiry creation/admission confirmation/batch assignment; fee payment, receipt, adjustment/refund and configured installment reminders; approved academic attendance/material/assignment/lecture/holiday/exam changes and exam reminders; website publication and verified communication credit purchase owner notice. These are asynchronous backend events, not CRM send operations. Domain targeting and external delivery omissions remain in the completed COM-BE feature documents. Subscription notices, general platform alert persistence, guardian/faculty targeting and multiple provider/financial workflows remain unsupported or incomplete as called out by COM-BE-25.

## Backend contract documentation gaps

The backend API reference is not uniformly schema-complete. In particular, provider configuration/supported-provider endpoints, sender identity endpoints, template approval mutations, and some purchase/payment response states are described as operation summaries rather than complete typed request/response schemas. The CRM copy preserves the documented contract and does not infer missing response fields. Before implementing those forms, frontend work should validate their exact payload and response DTOs against backend communication schemas and services or have backend API docs expanded. No missing endpoint is inferred here. Also, the COM-BE-38 final verification report/release gate was unavailable during COM-FE-23 review.
