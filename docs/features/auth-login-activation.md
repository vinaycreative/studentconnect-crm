# Feature: Login & Account Activation

Status: In Progress (UI built on a temporary mock API; backend integration pending)

Branch: feature/auth-login-activation

## 1. Goal

### User problem

Institute owners and staff need a way to sign in to the CRM. A newly registered owner needs to activate the account from an emailed link and set a password before first sign-in.

### Outcome

- Users sign in at `/` with an email or a verified mobile number and a password.
- Owners open the emailed activation link, set a password on one page (`/activate-account`), get redirected to login, and after signing in land on the initial institute setup screen.

## 2. User Flow

```text
Login
/  →  enter email or mobile + password  →  Sign in
   →  success: redirect (first login after activation → institute setup; otherwise → /dashboard)
   →  failure: inline error (wrong credentials / unverified mobile / inactive account)
   →  "Forgot password?" link    →  [route TBD]
   →  "Register your institute"  →  [route TBD]

Activation
Email link  →  /activate-account?token=<token>
   →  verify token
       ├─ valid            → show form (email prefilled, read-only) → Activate account
       │                        → success state → redirect to / (login)
       ├─ expired/invalid  → message + "Resend activation link"
       └─ already activated→ message + "Go to login"
```

## 3. Requirements

### Must Have

**Login (`/`)**

- REQ-01 Field: "Email or mobile number" (single input; frontend detects email vs mobile format).
- REQ-02 Field: Password with show/hide toggle.
- REQ-03 Action: Sign in (disabled + spinner while submitting).
- REQ-04 Link: Forgot password?
- REQ-05 Link: Register your institute.
- REQ-06 Mobile login only for verified mobile numbers; backend rejection is shown as a clear inline error.

**Account Activation & Set Password (`/activate-account`)** — one page, not two.

- REQ-07 Read the activation token from the link and verify it on page load.
- REQ-08 Field: Email address — prefilled and read-only when the backend returns it.
- REQ-09 Fields: New password, Confirm password (must match), each with show/hide toggle.
- REQ-10 Password rules follow the existing backend validation rules (mirrored in the Zod schema; backend remains the authority and its field errors are shown inline).
- REQ-11 Action: Activate account.
- REQ-12 Action: Resend activation link (shown only for expired link).
- REQ-13 Page states: Valid link · Expired or invalid link · Already activated · Activated successfully.
- REQ-14 After successful activation → redirect to login → after sign-in → initial institute setup screen.

### Out of Scope

- Forgot-password flow pages (only the link on login).
- Institute registration pages (only the link on login).
- Initial institute setup screen itself (only the redirect target).
- Social / OTP login.

## 4. Acceptance Criteria

- [ ] AC-01 `/` shows the login form with both fields, Sign in, Forgot password?, and Register your institute.
- [ ] AC-02 Password toggle switches between hidden and visible text and is keyboard/screen-reader accessible.
- [ ] AC-03 Empty / malformed email-or-mobile and empty password show inline errors without calling the API.
- [ ] AC-04 Wrong credentials, unverified mobile, and network errors show a clear inline error; the form stays filled (password cleared).
- [ ] AC-05 Successful sign-in redirects to the correct next screen.
- [ ] AC-06 `/activate-account` with a valid token shows the form with email prefilled and read-only.
- [ ] AC-07 Password not meeting backend rules or not matching confirmation shows inline errors.
- [ ] AC-08 Expired/invalid token shows the error state; Resend activation link sends a new link and confirms with a toast (expired only).
- [ ] AC-09 Already-activated token shows that state with a link to login.
- [ ] AC-10 Successful activation shows the success state, then redirects to `/`.
- [ ] AC-11 Missing token in URL is treated as invalid link.
- [ ] AC-12 Both pages work in Light / Dark / System and on mobile widths.

## 5. Architecture Check

### Does this fit the existing architecture?

Yes for UI/data flow. **Blocked** for the API/session contract: `ARCHITECTURE.md` → Authentication and API notes are `[PENDING CLARIFICATION]`.

### Existing patterns to reuse

- `lib/http.ts` (`http` + `HttpError`) for all requests.
- TanStack Query (`useQuery` for token verification, `useMutation` for sign in / activate / resend).
- React Hook Form + Zod via `@hookform/resolvers`.
- `components/ui/*` (Button, Input, Card), `sonner` toasts, `ThemeModeSwitcher`.
- `DESIGN.md` §4 standalone-route layout and §8 data states.

### Architecture changes required

- `/` changes from the Stage 3 root preview to the login page (route ownership change — needs approval).
- Session handling after login (HTTP-only cookie vs token; Next.js `proxy.ts` route protection) — needs backend contract; record in `DECISIONS.md` once confirmed.

## 6. Pages & UI

### Pages / Routes

- `app/(auth)/page.tsx` → `/` — Login (replaces `app/page.tsx`).
- `app/(auth)/activate-account/page.tsx` → `/activate-account` — Activation & set password.
- `app/(auth)/layout.tsx` — Centered standalone auth layout (brand mark + `ThemeToggle`), per `DESIGN.md` §4.

### Components

- `features/auth/components/login-form.tsx` — Login form.
- `features/auth/components/activate-account-view.tsx` — Switches between the four page states.
- `features/auth/components/activate-account-form.tsx` — Email (read-only) + new/confirm password.
- `features/auth/components/password-input.tsx` — Input with show/hide toggle (shared by both forms).
- shadcn primitives to add (same `base-nova` registry, no new library): `label`, `field`, `input-group`, `alert`.

### Relevant States

- Login: idle, validation error, submitting, server error, success (redirect).
- Activation: verifying (skeleton), valid (form), submitting, validation error, expired/invalid, already activated, success.

## 7. Data & API

### Data

| Data | Source | Purpose |
|---|---|---|
| Identifier (email/mobile), password | User input | Sign in |
| Activation token | URL query `?token=` | Verify link, activate |
| Email, token status | API (verify token) | Prefill + decide page state |
| New password | User input | Activate account |

### API Flow (endpoints are assumptions until the backend contract is confirmed)

| Action | Assumed endpoint |
|---|---|
| Sign in | `POST /auth/login` `{ identifier, password }` |
| Verify activation token | `POST /auth/institute/activation/status` → `{ status: pending_activation \| expired \| already_activated \| invalid }` |
| Activate account | `POST /auth/activation` `{ token, password, confirmPassword }` |
| Resend activation link | `POST /auth/activation/resend` `{ token \| email }` |

```text
Page → Feature Hook → TanStack Query → features/auth/api.ts → lib/http.ts → Axios → Backend API
```

API responses are validated with Zod (external contract).

### Local State

Password visibility toggles only (component state). No Zustand store needed unless the session contract requires client-side auth state.

## 8. Dependencies

### Existing Features

- None (first feature on top of the foundation).

### Infrastructure

- `lib/http.ts`, `lib/env.ts` (`NEXT_PUBLIC_API_BASE_URL`), `lib/query-client.ts`.

### External Services

- Centralized StudentConnect Backend API — auth endpoints, password rules, activation emails.

## 9. Implementation Plan

### Step 1 — Primitives & schemas

Add shadcn `label`, `field`, `input-group`, `alert`. Create `features/auth/schema.ts` (login, activation, API response schemas) and `types.ts`.

### Step 2 — API + hooks

`features/auth/api.ts` and hooks `use-login`, `use-activation-info`, `use-activate-account`, `use-resend-activation`.

### Step 3 — Login page

`(auth)` layout + login form at `/`; move/remove the root preview.

### Step 4 — Activation page

`/activate-account` with all four states (token read via `searchParams` in the server page, passed to the client view).

### Step 5 — Verify

Typecheck, lint, build; browser check of every state in Light/Dark and mobile width.

## 10. Files

```text
features/auth/
├── api.ts
├── components/
│   ├── login-form.tsx
│   ├── activate-account-view.tsx
│   ├── activate-account-form.tsx
│   └── password-input.tsx
├── hooks/
│   ├── use-login.ts
│   ├── use-activation-info.ts
│   ├── use-activate-account.ts
│   └── use-resend-activation.ts
├── constants.ts                   # auth routes + redirect timing
├── mock-api.ts                    # TEMPORARY in-memory backend stand-in
├── schema.ts
├── types.ts
└── index.ts

app/
├── page.tsx                       # removed (replaced by (auth)/page.tsx)
└── (auth)/
    ├── layout.tsx
    ├── page.tsx
    └── activate-account/page.tsx

components/ui/  label.tsx, field.tsx, input-group.tsx, alert.tsx (shadcn add)
```

## 11. Edge Cases

- Token missing, malformed, expired, already used.
- Mobile number not verified → backend error shown, suggest email login.
- Identifier with spaces / country code (`+91…`) — trim and normalise.
- Double submit (button disabled while pending).
- Network failure / backend down → error state with retry.
- Resend clicked repeatedly (disable while pending; respect backend rate limit message).
- Already signed-in user visiting `/` (redirect — depends on session contract).

## 12. Testing Plan

### Functional

- [ ] Login validation, success, wrong credentials, unverified mobile.
- [ ] Activation: valid / expired / invalid / already activated / success / resend.

### UI

- [ ] Loading state
- [ ] Empty state (n/a)
- [ ] Error state
- [ ] Light mode
- [ ] Dark mode
- [ ] System theme
- [ ] Responsive behavior

### Integration

- [ ] API/data behavior
- [ ] Navigation/routing (activation → login → institute setup)
- [ ] Related functionality (root preview removal does not break `/design-system`, `/dashboard`)

### Technical

- [ ] TypeScript/build checks
- [ ] Architecture boundaries respected
- [ ] No unnecessary dependency

## 13. Implementation Notes

### Planned vs Actual

- Built against a temporary in-memory mock (`features/auth/mock-api.ts`). `api.ts` switches to the real HTTP calls automatically once `NEXT_PUBLIC_API_BASE_URL` is set.
- Auth layout uses the existing icon `ThemeToggle` instead of `ThemeModeSwitcher`; the three-button switcher overflowed the header at 375px.
- Redesigned to the developer's visual reference: rounded framed window, soft gradient form side, pill logo, centred headings, pill inputs/buttons (`auth-styles.ts`), and an illustrated product panel (`auth-showcase.tsx`, decorative sample cards) on `lg+`. Brand emerald kept instead of the reference's yellow; no photo asset yet.
- Full-screen layout (no outer frame). The illustration was removed after review; the panel keeps only the sample cards.
- Register institute (`/register`) added on request: institute name, type (coaching/tuition/training), owner name, email, mobile, city → "Check your email" state. Fields are placeholders until the backend contract arrives; duplicate email or mobile returns 409 in the mock.
- `AuthFrame` (client) stays mounted across `(auth)` routes: on `/register` the form slides to the right and the panel to the left (700ms, disabled for reduced motion), and back on Sign in. The logo stays top-left and the theme toggle top-right of the screen; whichever sits over the panel gets a notch cut into the panel corner.
- Register form spacing tightened so it fits without scrolling at 1024×768 and 1440×900.
- `/` and `/activate-account` read `searchParams` inside a `<Suspense>` boundary (required by `cacheComponents`), so both are partially prerendered.
- `textarea.tsx` was added by shadcn as a dependency of `input-group.tsx`.
- Review round 2 (2026-12-08):
  - Inputs and buttons use a subtle `rounded-lg` radius instead of pills (`auth-styles.ts`: `authFieldClass`, `authButtonClass`).
  - Login has an in-field "Use phone / Use email" switch. Phone mode uses `PhoneInput` (fixed `+91`, digits only, 10-digit cap, paste-safe), sent to the API as E.164 `+91XXXXXXXXXX`. Register uses the same `PhoneInput`.
  - Every field is validated (`schema.ts`): email, 10-digit Indian mobile starting 6–9, letters-only names/city/state, institute name with letters/numbers/basic punctuation, plus `maxLength` on each input.
  - `AuthShowcase` was redrawn as a light, near-monochrome panel that follows the theme, and the page gradient's brand tint was reduced.
  - `SubmitButton` crossfades the idle and pending labels (with a shimmer) at a fixed size. Fields fade smoothly while busy, and login stays in "Opening your dashboard…" until the redirect lands.
  - `/register` moved to `app/(onboarding)/register` as a full-screen, two-step flow: header (logo + step `1/2`), a left panel (step, title, timeline, what-happens-next / details summary) next to the content, and a footer with a progress bar and Back / Continue / Create institute. Step 1 has the existing fields; step 2 has the three yearly plans from `features/auth/plans.ts` (Starter ₹14,999, Growth ₹29,999, Professional ₹59,999) and the all-features list. `AuthFrame` no longer swaps sides.
  - Autofilled email no longer shows square corners over the field border.
  - Register step 1 picks State from a searchable dropdown of Indian states/UTs (`components/ui/combobox.tsx`). City is a type-or-pick field suggesting major cities for the chosen state (`features/auth/india-locations.ts`, `location-fields.tsx`). Changing the state clears a city that doesn't belong to it.
  - Register step 2 plan cards show the monthly equivalent, a capacity meter and a "Most popular" badge, and the all-features grid sits below them. The left panel has a study illustration (`study-illustration.tsx`).
  - `AuthShowcase` is a sample "today at your institute" dashboard (stats, today's batches, a floating enquiry and fee receipt). On screens at least 820px tall it adds weekly attendance and admissions funnel cards so the panel has no empty space. All of it is aria-hidden sample content.
  - `/forgot-password` page added. The backend reset endpoints are now available; wire `requestPasswordReset` to `POST /auth/institute/forgot-password` and add the token-based reset-password screen.

### Assumptions (placeholders until the backend contract is shared)

- Activation link format: `/activate-account?token=<token>`.
- Endpoints and payloads in §7 and response schemas in `schema.ts`.
- Password rules: min 8 chars, upper, lower, number, special character (`passwordRules` in `schema.ts`).
- Mobile login: Indian 10-digit numbers, optional `+91`/`0` prefix.
- Login response tells whether institute setup is pending (`requiresInstituteSetup`).
- No session is stored after sign-in; session handling and route protection wait for the auth contract.

### Mock data (remove with `mock-api.ts`)

| Case | Value |
|---|---|
| Login (email) | `owner@demo-institute.in` / `Demo@1234` |
| Login (verified mobile) | `9876543210` / `Demo@1234` |
| Unverified mobile error | `9123456789` / `Demo@1234` |
| Valid link | `/activate-account?token=demo-valid` |
| Expired link | `/activate-account?token=demo-expired` |
| Already activated | `/activate-account?token=demo-activated` |
| Invalid link | any other or missing token |
| Register duplicate | email `owner@demo-institute.in` or mobile `9876543210` |

## 14. Known Gaps

- Forgot password UI exists at `/forgot-password`; replace the current `requestPasswordReset` stub in `features/auth/api.ts` and add the reset-password page using the contract in `docs/api/authentication.md`.
- Institute setup (`/institute-setup`) is a separate feature; the redirect currently 404s.
- The plan picked during registration is not sent to the backend: `POST /institutes/register` has no plan field and payment processing isn't available yet (`docs/api/README.md`).
- Real backend integration: endpoints, password rules, session storage, route protection (`proxy.ts`), redirecting signed-in users away from `/`.
- `app/design-system` "Back to root preview" button now leads to the login page.

## 15. Completion

### Final Status

Needs Review — UI complete on mock API; blocked on backend contract for completion.

### Verification Evidence

| ID | Expected | Evidence | Result |
|---|---|---|---|
| AC-01 | Login form with fields, actions and links | Browser: `/` renders all elements | PASS |
| AC-02 | Password show/hide toggle | Browser: toggle switches type; `aria-pressed` + label update | PASS |
| AC-03 | Client validation without API call | Browser: empty / `abc` show inline errors | PASS |
| AC-04 | Server errors inline, password cleared | Browser: unverified mobile → alert, password reset | PASS (mock) |
| AC-05 | Redirect after sign-in | Browser: newly activated owner → `/institute-setup` (route not built yet) | PASS (mock) |
| AC-06 | Valid link → form, email read-only | Browser: `token=demo-valid` | PASS (mock) |
| AC-07 | Password rules + mismatch errors | Browser: weak/mismatched input → rules red, "Passwords do not match" | PASS |
| AC-08 | Expired link → resend + toast | Browser: `token=demo-expired` → resend → "Check your email" + toast | PASS (mock) |
| AC-09 | Already activated state | Browser: `token=demo-activated` | PASS (mock) |
| AC-10 | Success state → redirect to login | Browser: success card, auto-redirect to `/?activated=1` with banner | PASS |
| AC-11 | Missing token → invalid | Browser: `/activate-account` → invalid state | PASS |
| AC-12 | Light/Dark, mobile | Browser: dark mode + 375px for both pages | PASS |

### Verification

- [x] Acceptance criteria passed (against mock API)
- [x] Relevant edge cases verified
- [x] Existing functionality verified (`next build` lists all CRM routes)
- [x] Technical checks passed (`tsc`, `eslint`, `next build`)
- [x] Verification evidence recorded

### Documentation

- [x] Feature document updated
- [x] `STATE.md` updated
- [x] `CHANGELOG.md` updated
- [ ] `DECISIONS.md` updated when required (none yet — backend auth decisions pending)
- [x] Successful commit made on feature branch (`feature/auth-login-activation`)
