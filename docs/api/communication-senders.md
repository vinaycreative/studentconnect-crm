# Sender Identity Management API

Sender identity management supports email (`smtp`, `ses`), SMS (`msg91`), and WhatsApp (`meta_cloud`, `msg91`) with two ownership models:
- **StudentConnect-managed (`ownership_model = 'managed'`)**: `institute_id IS NULL`, must reference a `managed` provider, and must be **explicitly assigned** to an institute before that institute can see or use it.
- **Institute-owned (`ownership_model = 'institute'`)**: belongs to one institute, may reference an authorized `managed` provider or an owned `institute` provider, and is never visible to other institutes.

Sender identities store **no provider credentials**. `in_app` notifications require no sender identity.

Structural validation and simulated verification are distinct from remote provider approval (which belongs to **COM-BE-12–14**).

Institute-owned sender identities in inactive or active state count toward institute-scoped `communication.senders.limit` (Trial 5; paid tiers unlimited). Managed senders and managed-to-institute assignments do not count. When capacity is reached, creation or activation can return `403 ENTITLEMENT_LIMIT_EXCEEDED`; disabled/missing entitlement and unavailable subscription remain distinct 403 errors. Disabled institute-owned senders do not count. See [subscriptions.md](subscriptions.md) for returned usage fields.

## Supported combinations

| Channel | Providers | Identity types |
|---|---|---|
| `email` | `smtp`, `ses` | `email_address`, `email_domain` |
| `sms` | `msg91` | `sms_sender_id` |
| `whatsapp` | `meta_cloud`, `msg91` | `whatsapp_phone` (E.164) |

Header-injection control characters (`\r`, `\n`, `\0`) and sensitive credential keys inside `metadata` are rejected.


## Institute APIs (`/v1/institutes/:instituteId/communication/sender-identities`)

Reuses `communication.providers.read` and `communication.providers.manage`.

- `GET /available` (`read`) — lists institute-owned identities plus explicitly assigned managed identities.
- `GET /` (`read`) — lists institute-owned sender identities only.
- `POST /` (`manage`) — creates an institute-owned sender identity (`unverified` / `inactive`).
- `GET /:id` (`read`) — retrieves an owned or assigned sender identity.
- `PATCH /:id` (`manage`) — updates approved fields (`expected_version`); verification-sensitive edits invalidate approval. Cannot set `verification_status` directly.
- `POST /:id/simulate-verification` (`manage`) — simulated verification only when `is_simulated = true` outside production.
- `POST /:id/activate` (`manage`) — activates a verified sender on an available provider.
- `POST /:id/disable` (`manage`) — disables a sender.
- `GET /defaults` (`read`) — lists default sender selections per `(channel, provider_config_id)`.
- `PUT /defaults` (`manage`) — atomically sets default sender (`{ channel, provider_config_id, sender_identity_id }`). Enforces active/verified status, ownership/assignment, channel match, and provider match via DB trigger.

## Internal sender resolver

`resolveSenderIdentity({ instituteId, channel, providerConfigId?, senderIdentityId? })` in `src/modules/communication/senders/resolver.service.ts` returns safe metadata (no credentials, no silent fallback) and stable reason codes:
- `SENDER_NOT_SELECTED`
- `SENDER_NOT_FOUND`
- `SENDER_NOT_AUTHORIZED`
- `SENDER_DISABLED`
- `SENDER_NOT_VERIFIED`
- `PROVIDER_UNAVAILABLE`
- `PROVIDER_MISMATCH`
- `CHANNEL_MISMATCH`
- `SIMULATED_ONLY`
- `INTEGRATION_UNAVAILABLE`
