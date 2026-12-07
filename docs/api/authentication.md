# Institute Authentication API

Read [README.md](README.md) for the base URL, shared headers, response envelopes and development configuration. All paths below are relative to the `/v1` API base. This is CRM institute authentication, not platform or student authentication.

## 1. Data types

```typescript
interface AuthAccount {
  id: string
  email: string | null
  phone: string | null
  email_verified_at: string | null
  phone_verified_at: string | null
  status: "pending" | "active" | "disabled"
  last_login_at: string | null
  created_at: string
  updated_at: string
}

interface AuthSession {
  id: string
  auth_id: string
  ip_address: string | null
  user_agent: string | null
  created_at: string
  last_used_at: string
  expires_at: string
  revoked_at: string | null
}

interface TokenBundle {
  access_token: string
  token_type: "Bearer"
  expires_in: number
  refresh_token: string
  session: AuthSession
}

interface LoginResult extends TokenBundle {
  account: AuthAccount
}
```

IDs are UUIDs; timestamps are strings. Personal names are institute membership fields, not global authentication account fields. Response bodies are wrapped in `{data: ...}` unless otherwise stated.

## 2. Login

**POST `/auth/institute/login`** — public.

```json
{
  "identifier": "owner@example.com",
  "password": "Example123"
}
```

| Field      | Validation                                                             |
| ---------- | ---------------------------------------------------------------------- |
| identifier | Required, trimmed, 1–320 characters; valid email or E.164 phone number |
| password   | Required, 1–128 characters                                             |

Email is normalized to lowercase. Phone is normalized by stripping spaces, hyphens and parentheses, then validated as `+` followed by 7–15 digits, with first digit nonzero. Example: `+919876543210`. The identifier used for login must be verified. Registration does not verify the phone number automatically.

**Response: 200**, `{data: LoginResult}`. Also sets the refresh cookie.

```json
{
  "data": {
    "account": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "owner@example.com",
      "phone": "+919876543210",
      "email_verified_at": "2026-12-04T10:00:00Z",
      "phone_verified_at": null,
      "status": "active",
      "last_login_at": "2026-12-04T10:10:00Z",
      "created_at": "2026-12-04T09:00:00Z",
      "updated_at": "2026-12-04T10:10:00Z"
    },
    "access_token": "example-access-token",
    "token_type": "Bearer",
    "expires_in": 900,
    "refresh_token": "example-refresh-token",
    "session": {
      "id": "550e8400-e29b-41d4-a716-446655440001",
      "auth_id": "550e8400-e29b-41d4-a716-446655440000",
      "ip_address": null,
      "user_agent": null,
      "created_at": "2026-12-04T10:10:00Z",
      "last_used_at": "2026-12-04T10:10:00Z",
      "expires_at": "2027-01-03T10:10:00Z",
      "revoked_at": null
    }
  }
}
```

Example values are synthetic.

| Error code              | HTTP |
| ----------------------- | ---- |
| VALIDATION_ERROR        | 400  |
| INVALID_CREDENTIALS     | 401  |
| ACCOUNT_DISABLED        | 403  |
| IDENTIFIER_NOT_VERIFIED | 403  |

Public authentication requests are rate-limited (429 possible). A pending account without a password can return `INVALID_CREDENTIALS`; do not assume login always identifies an unactivated account.

Frontend login form: email/mobile number, password, show/hide password, sign-in action. After login, retain access token securely, retrieve onboarding status, resolve an accessible institute and route to setup or CRM. See [institutes.md](institutes.md). Forgot-password/reset integration is not specified in this handoff; do not invent a reset endpoint.

## 3. Refresh token

**POST `/auth/institute/refresh`** — uses a refresh credential, no access token required.

Browser request with refresh cookie:

```json
{}
```

To maintain selected institute scope:

```json
{ "institute_id": "550e8400-e29b-41d4-a716-446655440002" }
```

Both `institute_id` (UUID) and `refresh_token` (nonempty string) are optional body fields. The backend uses the body token if present, otherwise the cookie. Browser clients should send only the optional institute ID, relying on the HttpOnly cookie. Omitting institute ID issues an unscoped access token.

**Response: 200**, `{data: TokenBundle}`. Refresh returns no account field. A new refresh cookie is set and the previous refresh token is invalidated.

| Error code              | HTTP |
| ----------------------- | ---- |
| INVALID_REFRESH_TOKEN   | 401  |
| REFRESH_TOKEN_REUSED    | 401  |
| SESSION_REVOKED         | 401  |
| SESSION_EXPIRED         | 401  |
| ACCOUNT_DISABLED        | 403  |
| INSTITUTE_ACCESS_DENIED | 403  |

Refresh-token reuse revokes the entire affected session, including successor credentials. Frontend implementation requirements:

- Use a shared single-flight refresh operation within the application; coordinate rotation across tabs sharing the cookie.
- Never independently refresh every failed request or reuse an old refresh token.
- Retry an eligible authentication failure at most once with the new access token; do not loop on refresh/login endpoints or refresh generic permission failures.
- On terminal session failure, clear authentication/private cache and return to login. A denied institute scope requires resolving authorized institute context; do not blindly retry the same scope.
- On reload, restore session using cookie-based refresh, then retrieve current account/onboarding as needed. Do not render private pages before authentication is resolved.

These are frontend integration recommendations, not additional backend endpoints.

## 4. Cookie and token configuration

| Setting                | Default backend behavior  |
| ---------------------- | ------------------------- |
| Refresh cookie name    | `sc_institute_refresh`    |
| HttpOnly               | true                      |
| Secure                 | true in production        |
| SameSite               | lax                       |
| Path                   | `/v1/auth/institute`      |
| Refresh cookie max age | 30 days (2592000 seconds) |
| Access token TTL       | 900 seconds (15 minutes)  |

Values are configurable. Use returned `expires_in`, not a fixed frontend timeout. Backend returns the refresh token in JSON as well, but browser clients should not persist or log it. Keep access tokens in memory; avoid localStorage/sessionStorage for credentials. Use `credentials: "include"` on browser API requests. Keep frontend and API same-site or use a properly configured proxy that preserves cookies and compatible paths. CORS alone cannot make a SameSite=Lax cookie work on cross-site fetch requests. Production Secure cookies require HTTPS. Confirm deployment topology before production integration.

## 5. Current account

**GET `/auth/institute/me`** — bearer required, no body.

**Response: 200**

```typescript
{
  data: {
    account: AuthAccount
  }
}
```

Returns global authentication account, not institute membership or permissions. Handle authentication errors using shared rules. Retrieve institute-specific context separately.

## 6. Logout

**POST `/auth/institute/logout`** — bearer required, no body.

**Response: 204 No Content**. Backend revokes the current session and clears its refresh cookie. Do not parse JSON.

After successful logout, clear access token, current account, institute/branch selection and private cached data. Do not represent a failed backend logout as a confirmed server-side revocation. Prevent in-flight refresh from re-establishing a logged-out frontend session.

## 7. Account activation and set password

Registration is documented in [institutes.md](institutes.md). Default activation URL:

```text
http://localhost:3000/activate?token=ACTIVATION_TOKEN
```

Backend setting: `INSTITUTE_ACTIVATION_BASE_URL`. The token is provided in the URL; there is no separate activation-token inspection endpoint specified here. The form needs new password and confirm password. Do not require an email field or assume an email can be recovered from the token.

**POST `/institutes/activate`** — public.

```json
{
  "token": "activation-token-from-url",
  "password": "SecurePassword123"
}
```

| Field    | Validation                                                               |
| -------- | ------------------------------------------------------------------------ |
| token    | Required, nonempty, trimmed string                                       |
| password | 8–128 characters, at least one ASCII letter and digit, no null character |

Confirm password is frontend-only; do not send it. The backend does not require an uppercase letter or special character.

**Response: 200**, sets refresh cookie.

```typescript
interface ActivateInstituteResult extends LoginResult {
  setup_required: boolean
  institutes: InstituteWithMembership[]
}
// HTTP body: { data: ActivateInstituteResult }
```

`InstituteWithMembership` is defined in [institutes.md](institutes.md).

Activation sets password, verifies email, activates account and issues an authenticated session. A separate login is not necessary. Route to setup or CRM based on returned state. Remove the activation token from the URL after success; do not log or persist it.

| Error code               | HTTP |
| ------------------------ | ---- |
| INVALID_ACTIVATION_TOKEN | 400  |
| ACTIVATION_TOKEN_EXPIRED | 400  |
| VALIDATION_ERROR         | 400  |

Invalid and already-used tokens can share the same error. Default activation lifetime is 24 hours. External email delivery is pending in this milestone.

## 8. Resend activation

**POST `/institutes/resend-activation`** — public.

```json
{ "email": "owner@example.com" }
```

Valid normalized email, maximum 320 characters.

**Response: 200**

```json
{ "data": { "sent": true } }
```

This generic response does not prove that the account exists or that email was delivered. Show a neutral confirmation. Default resend cooldown is 60 seconds; handle `429 ACTIVATION_RESEND_COOLDOWN` and other rate-limit responses. Ask for email on the resend form if not already known.

## 9. Integration checkpoints

- Login succeeds with an authorized seeded account; invalid credentials are handled.
- Protected API receives bearer token; 204 is not parsed as JSON.
- Reload restores session via refresh; concurrent failed requests do not rotate independently.
- Institute-scoped refresh preserves intended context.
- Logout revokes session and removes private frontend state.
- Activation establishes session without second login, and expired/used link states are handled.

Other authentication features (session management UI, change password, secondary identifier verification) are outside the initial handoff scope. Obtain their detailed contracts before integrating them.
