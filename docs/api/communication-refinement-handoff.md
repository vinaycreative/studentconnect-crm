# Communication API Refinement Handoff (COM-FE-23)

This document records contract deltas verified against the current `studentconnect-backend` implementation for COM-BE-26–37. Existing endpoint payloads, permissions, and state definitions remain in the linked API references. This is a CRM documentation and integration handoff; it does not authorize provider activation.

## Source and verification boundary

Reviewed the backend route registration and implementation, request/settings schemas, policy resolution, contextual resource resolver, notification/reminder handlers, template resolver, delivery and accounting paths, `docs/api/communication-frontend-handoff.md`, and COM-BE-35–37 feature notes. Contracts below were checked by source inspection, not by live API calls.

The requested COM-BE-38 final verification report and release gate are absent from the available backend repository. The latest recorded evidence is COM-BE-37 partial: unit/type/lint/build checks are reported passing, but focused end-to-end accounting/provider integration was not verified. This documentation does not treat that as a release sign-off.

## Effective defaults and preference behavior

An institute without a persisted communication settings row receives effective defaults. The same resolver fills unset fields in a partial stored settings object:

| Setting | Effective default |
| --- | --- |
| Global channels | `in_app: true`; `email`, `sms`, and `whatsapp: false` unless legacy institute communication flags are present |
| Categories | Enabled by default: `announcement`, `enquiry`, `student`, `fees`, `attendance`, `academic`, `exam`, `website`, `communication`, `subscription` |
| Category-channel overrides | Unset values inherit the global channel setting |
| Guardians | Disabled; targeting `primary` if later enabled |
| Quiet hours | Enabled, 21:00–08:00 in institute timezone |
| Event and reminder policies | Effective policy merges supported built-in defaults with institute overrides |
| Credit low-balance threshold | Opt-in; absent/null means no low-credit threshold alert |

Effective channel availability is `global channel enabled AND category enabled AND (explicit category-channel value OR inherited global setting)`. `PATCH /communication/settings` merges supplied keys and preserves omitted settings. A category-channel field set to `null` clears that override and restores inheritance. Event policy entries can be set to `null` to restore the built-in event policy. `PUT /communication/reminders` replaces the reminder map; omitted reminders therefore return to built-in defaults. Settings updates use `expected_version`; stale writes conflict.

These are policy defaults, not delivery guarantees. In-app notification creation does not need provider credentials, channel credits, or external provider setup. Global/category policy, recipient preferences, business eligibility and runtime event processing still apply. External channels default off and remain blocked by `EXTERNAL_POLICY_PENDING` and the delivery worker guard even if a setting is enabled.

For complete routes, request rules and examples, see [settings, preferences and consent](communication-settings-consent.md). Personal member preferences are self-scoped; their channel/category values do not grant provider readiness or override institute eligibility.

## Built-in event notifications and reminders

The backend supports automatic in-app business notifications through domain event producers and the communication worker. The following are notable current event families, not a promise that every event in the outbox catalog produces a notification:

- Enquiries: `enquiry.created`, `enquiry.assigned` (institute members).
- Student lifecycle: admission confirmed and batch assignment changed.
- Fees: agreement available, due-date changed, payment confirmed, receipt available, adjustment and refund events.
- Attendance: finalized absence and correction.
- Academics: lecture rescheduled/cancelled, holiday changed, material and assignment publication, assignment deadline changed, and evaluation.
- Examinations: scheduled, schedule changed, cancelled, results published/corrected; reminders use the exam schedule policy.
- Subscription and communication operations: trial started/expiry/renewal, subscription expiry reminders, low/depleted credits, manual adjustments, invalid provider status and terminal request delivery failure.

Built-in reminder policies default to enabled and in-app:

| Policy | Default recipients and timing |
| --- | --- |
| `enquiry_follow_up` | Institute member, at scheduled follow-up time |
| `fee_upcoming` | Student, 3 days before and on due date (`days_before: [3, 0]`) |
| `fee_overdue` | Student, 3, 6, 9, 12 and 15 days after due date |
| `assignment_deadline` | Student, 24 hours before deadline |
| `exam_schedule` | Student, 24 hours before examination |
| `subscription_expiry` | Institute member/owner, 7 and 1 day before expiry |

Supported policies can be disabled or customized with their documented offset bounds. Reminder handlers revalidate the current resource before enqueueing, so paid installments, completed follow-ups, changed schedules, ineligible assignment/exam participation, and renewed subscriptions suppress stale occurrences. Occurrence deduplication and worker/scheduler runtime are backend-owned; the worker and scheduler are disabled by default at runtime. Guardian/faculty intent in some event paths does not turn on external delivery or create guardian accounts. COM-BE-36 low-credit notices are opt-in because the threshold is unset by default.

Reminder occurrence state is internal scheduler data (not a CRM API): `pending`, `queued`, `dispatched`, `suppressed`, `deferred`, `expired`, `failed`. A successful in-app notice becomes `dispatched`. Revalidation/policy suppression records a reason code, including resource lifecycle changes (`INSTALLMENT_SETTLED`, `FOLLOWUP_COMPLETED`, `ASSIGNMENT_DEADLINE_CHANGED`, `EXAM_SCHEDULE_CHANGED`), disabled policy/target (`REMINDER_DISABLED`, `TARGET_DISABLED`, `CHANNEL_OR_CATEGORY_DISABLED`), preference changes (`PREFERENCE_DISABLED`), and unavailable recipients. Exact codes vary by reminder handler.

The `GET/PATCH /communication/events` and `GET/PUT /communication/reminders` contracts and all supported event identifiers remain governed by the backend schemas. CRM should render only policies returned by the API and should not infer arbitrary event types from labels.

## Contextual communication (COM-BE-35)

Contextual communication extends the existing endpoints; it does not add a separate route:

- `POST /v1/institutes/:instituteId/communication/preview`
- `POST /v1/institutes/:instituteId/communication/requests`

Both accept optional `source_reference: { resource_type, resource_id }`. Supported resource types are `enquiry`, `student`, `fee_installment`, `batch`, `attendance_absence`, `lecture`, `holiday`, `assignment`, `examination`, and `published_result`. The backend resolves current tenant data, the matching category, recipient audience, authoritative template variables and, where mapped, a system template. The domain read permission for the resource plus existing communication read/send permission is required unless owner access applies. Selected targets cannot expand beyond the contextual audience. Requests without explicit recipient categories default to `enquiry` for enquiry context and `student` for other contexts; guardian inclusion must be explicit.

Example fee installment preview:

```json
{
  "category": "fees",
  "source_reference": {
    "resource_type": "fee_installment",
    "resource_id": "00000000-0000-4000-8000-000000000123"
  },
  "targets": [],
  "recipient_categories": [],
  "channels": ["in_app"],
  "request_type": "individual",
  "composition": { "mode": "template", "variables": {} }
}
```

Example bulk batch preview uses the same shape with `category: "academic"`, `source_reference.resource_type: "batch"`, the batch UUID, `request_type: "bulk"`, empty `targets` and `recipient_categories`, and `channels: ["in_app"]`. For submission, add a stable `idempotency_key`; an optional future `scheduled_at` is also accepted. Preview is side-effect free. Submission stores the reference and request history returns it. Scheduled execution re-resolves the resource and audience; stale/missing context can fail rather than send to an old snapshot.

Contextual preview returns the existing preview response envelope and summary fields (`eligible_count`, `deferred_count`, `suppressed_count`, `invalid_count`, channel summaries and exclusion reasons), plus the resolved contextual `source_reference`; it does not return raw contact data. Submission returns the existing request response/status and the persisted reference. Validation/auth failures include `CONTEXT_CATEGORY_MISMATCH`, `CONTEXT_TARGET_MISMATCH`, `CONTEXT_PERMISSION_DENIED`, `TARGETS_REQUIRED`, or `CONTEXT_TARGETS_UNAVAILABLE` for scheduled revalidation, alongside the shared request validation and authorization errors.

Other supported contexts include student communication, enquiry follow-up, finalized attendance absence, lecture, holiday, published assignment, scheduled examination and published result. A single source reference is supported per request; bulk communication across multiple fee installments with distinct installment-specific amounts/dates is not supported. Enquiry external delivery remains blocked by consent/policy guards. The complete common request contract and existing contextual examples are in [individual and bulk requests](communication-requests.md).

## Templates, provider readiness, and accounting boundary

System templates are available as backend defaults; standard in-app communication does not require an institute to create a template first. Contextual requests can select a mapped system template when template mode omits an explicit template ID/key. Template resolution still applies institute override, system template and permitted language fallback rules. Rendering support does not establish provider approval, and simulated approval is not external readiness. See [templates](communication-templates.md).

Current external adapters include platform-managed Resend email, institute-managed SMTP, MSG91 SMS, Meta Cloud API WhatsApp, MSG91 WhatsApp where configured, and simulated adapters. Configuration, sender authorization, consent, template approval, entitlement and operational availability are separate conditions. The worker remains simulated only; no real dispatch is supported by the current release gate.

In-app notifications consume no communication credits. Credit balance and accounting APIs expose available/reserved amounts and ledger-derived history, while pricing estimates remain estimates. COM-BE-37 reports that request/worker dispatch is not wired through authoritative price resolution, reservation, settlement or release. Real dispatch must stay unavailable. Do not expose internal service-role accounting RPCs as CRM endpoints. See [accounting](communication-accounting.md), [deliveries](communication-deliveries.md), [providers](communication-providers.md), and [credit purchases](communication-credit-purchases.md).

## CRM integration impact for COM-FE-24–29

| Area | Existing CRM state | Handoff |
| --- | --- | --- |
| Notifications | Existing global bell and member-scoped inbox can be retained. | Expand supported notification category/type and action rendering from backend payloads; preserve self-scope and read APIs. No public create endpoint exists. |
| Settings | Existing settings APIs/types cover global settings and policies, but docs/types must account for `subscription`, `category_channels`, low-credit threshold, default event/reminder policies and inheritance/reset semantics. | Use API-returned effective state; simplify setup around built-in in-app behavior. Keep provider readiness separate. |
| Messages | Existing composer, preview, submit and schedule flows are reusable. Current request client/types do not model `source_reference`. | Add typed contextual request fields and source-resource initialization; keep current audience/composition workflow for non-contextual requests. |
| Contextual actions | COM-FE-21 has a query-string audience prefill bridge, not backend contextual resource resolution. | Add resource references at business-module entry points; frontend target prefill alone does not provide authoritative template variables or resource revalidation. |
| Templates | Existing template list/editor/preview and approval UI can be reused. | Show system templates as usable defaults; distinguish rendering, provider approval and real delivery readiness. |
| History and usage | Existing request/delivery/usage/credit views and API clients exist. | Preserve estimate vs settled accounting distinction, in-app zero-credit behavior, simulated delivery labels, and blocked external actions. |
| Navigation | Current communication pages exist. | Target structure remains Overview, Messages, Announcements, History, Settings; place Automation, Notifications, Channels, Templates, Usage & Credits under Communication Settings. COM-FE-23 does not move routes. |

COM-FE-24 can proceed with contract-aware documentation and backend code availability, but the full communication release cannot be called ready: COM-BE-38 evidence is missing and COM-BE-37 external delivery/accounting integration is still blocked. Frontend work should keep external send/payment controls gated by returned capability and readiness fields.

## Source notes

- Backend authoritative docs: `docs/api/communication-frontend-handoff.md`; `docs/features/com-be-35-contextual-communication-api.md`; `docs/features/com-be-36-subscription-operational-notifications.md`; `docs/features/com-be-37-external-delivery-accounting-security.md`.
- Backend implementation inspected: communication settings policy/routes, contextual request contracts/resolver/service, notification handlers, reminder handlers/scheduler, template resolution, delivery worker and accounting routes.
- COM-BE-38 report/release gate: not present in the available backend checkout at time of review.
