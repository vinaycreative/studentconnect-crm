# Architecture

This file is the single source of truth for the technical stack and boundaries.

## Standard Foundation

| Area           | Standard                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| Framework      | Next.js (App Router)                                                                                     |
| Language       | TypeScript                                                                                               |
| Routing        | Next.js App Router                                                                                       |
| Styling engine | Tailwind CSS v4                                                                                          |
| UI Components  | shadcn/ui                                                                                                |
| Theme          | Light / Dark / System via `next-themes` + shadcn/ui CSS variables                                        |
| Icons          | `lucide-react`                                                                                           |
| Fonts          | `next/font`                                                                                              |
| Images         | `next/image`                                                                                             |
| HTTP           | Axios (via `lib/http.ts`)                                                                                |
| Server state   | TanStack Query v5                                                                                        |
| Client state   | Zustand                                                                                                  |
| Validation     | Zod                                                                                                      |
| Forms          | React Hook Form + Zod                                                                                    |
| Toasts         | shadcn/ui Sonner                                                                                         |
| Dates          | `date-fns`                                                                                               |
| API pattern    | Next.js API Routes (small projects) / separate Node.js + Express (larger projects) — decided per project |

Do not hardcode package versions in this master template. Resolve compatible versions against the project's Next.js version.

## Data Flow

```text
Page / Component
      ↓
Feature Hook
      ↓
TanStack Query
      ↓
Feature API Service
      ↓
lib/http.ts
      ↓
Axios
      ↓
External API / Next.js API Route
```

Pages and components must never call Axios directly.

## Server-Side Data Flow

When API-backed server logic exists, use this boundary unless the project-specific architecture explicitly defines another pattern:

```text
API Route / Controller
      ↓
Authentication / Authorization
      ↓
Request Validation
      ↓
Service / Use Case
      ↓
Repository / Data Access
      ↓
Database / External Service
```

Keep route/controller code thin. Put reusable or materially complex business rules in service/use-case code.

## State Ownership

```text
React state
→ Local component state

Zustand
→ Shared client/application state

TanStack Query
→ Server/API state

localStorage / sessionStorage
→ Persistent non-sensitive client data

HTTP-only cookies / server session
→ Sensitive credentials, tokens, auth state
```

Do not duplicate server state in Zustand without a documented reason.

## Styling & Theme

Tailwind CSS v4 is the default styling system. shadcn/ui provides components and CSS-variable theming.

Every project supports Light, Dark, and System modes through `next-themes`.

Use semantic design tokens rather than raw colors.

## UI Defaults

- shadcn/ui for common primitives.
- `components/ui/` contains shadcn/ui primitives.
- `components/common/` contains custom shared UI not provided by shadcn/ui.
- Lucide React for icons.
- Next.js Image over `<img>`.
- shadcn/ui Sonner for notifications.

## Forms & Validation

Use React Hook Form + Zod for forms.

Use Zod at important runtime boundaries. Validate external, untrusted, or contract-sensitive API responses at runtime. Fully controlled internal contracts may use TypeScript types when the contract is guaranteed by the same codebase.

## Project Structure

```text
src/
├── app/
├── features/
│   └── <feature-name>/
│       ├── api.ts
│       ├── components/
│       ├── hooks/
│       ├── store.ts
│       ├── schema.ts
│       ├── types.ts
│       └── index.ts
├── components/
│   ├── ui/
│   └── common/
├── lib/
│   ├── http.ts
│   ├── query-client.ts
│   ├── env.ts
│   └── utils.ts
├── store/
├── hooks/
├── types/
└── styles/

design/
├── system/
└── screens/

docs/
├── DESIGN.md
└── ...
```

## Boundaries

- `app/` contains routes and thin page composition.
- Feature business logic belongs in `features/<feature-name>/`.
- Feature components are private.
- Feature API calls live in `api.ts`.
- `lib/` contains infrastructure.
- `components/ui/` contains shadcn/ui primitives.
- `components/common/` contains custom shared UI.

## Project-Specific Architecture

> **Status: PARTIAL — BLOCKED ON CLARIFICATION.** Do not begin Stage 2 foundation setup or API-backed feature work until the `[PENDING CLARIFICATION]` items below are confirmed by the developer.

### Repository Layout Note

The repository preserves the existing root-level layout (`app/`, `components/`, `features/`, `hooks/`, `lib/`, `config/` without a `src/` wrapper) and shadcn/ui (`base-nova` style backed by `@base-ui/react`). Shared non-shadcn UI in the preliminary shell lives in `components/shared/` (with `components/providers/` for app providers).

### API pattern

- **Primary Backend:** Centralized external backend API (manages business logic, authentication, authorization, and data persistence).
- **Frontend Integration Mode:** `[PENDING CLARIFICATION — confirm backend stack/protocol (e.g., REST/JSON), whether Next.js calls it directly from browser/SSR or via Next.js Route Handler BFF proxies, and base URL / env var contract]`

### Feature folders

Current UI-only feature folders observed in `features/` (mock data currently lives in `lib/data/*.ts`, without `api.ts`, `hooks/`, `store.ts`, `schema.ts`, `types.ts`, or `index.ts` yet):

- `features/dashboard/` — Dashboard summary cards, recent batches, and quick actions
- `features/enquiries/` — Prospective student enquiries table columns
- `features/students/` — Student directory table columns
- `features/courses/` — Courses & subjects table columns
- `features/batches/` — Batch management table columns
- `features/sessions/` — Session schedule table columns (existing UI shell)
- `features/classrooms/` — Classroom capacity/availability table columns (existing UI shell)
- `features/professors/` — Faculty/professors table columns (existing UI shell)
- `features/staff/` — Staff management table columns
- `features/fees/` — Fee payments table columns
- `features/settings/` — Institute settings sections

Planned/missing core product areas from `PROJECT.md` (pending module mapping confirmation): Admissions & Enrollments, Attendance Management, Examinations & Results, Communication, Reports & Analytics.

### External services

- **Centralized StudentConnect Backend API:** Business logic, auth, RBAC, multi-tenant data persistence (`[PENDING CLARIFICATION: base URL, environments, and API docs/OpenAPI availability]`).
- **Additional third-party services (notifications/WhatsApp/SMS/email/payments/file storage):** `[PENDING CLARIFICATION — confirm whether handled purely by the centralized backend or directly by the frontend]`

### Authentication

`[PENDING CLARIFICATION — confirm auth mechanism (e.g., HTTP-only cookie session vs JWT bearer + refresh, login endpoint, RBAC/permissions payload shape, and how active institute/tenant context is transmitted)]`

### API notes

`[PENDING CLARIFICATION — confirm base URL, tenant scoping header/claim/subdomain convention, pagination/filtering/error envelope shape, and caching rules]`

### Persistence

- **Server data:** Persisted by the centralized backend API (currently stubbed in `lib/data/*.ts` for the UI prototype).
- **Client UI state:** Theme preference (`next-themes`) and sidebar/UI state; active institute/session persistence strategy is `[PENDING CLARIFICATION]`.

### Server Boundaries

- Centralized backend owns domain business logic, database persistence, authentication verification, and tenant/role authorization.
- Next.js frontend owns routing, SSR/client rendering, form validation (Zod + React Hook Form), server-state caching (TanStack Query via `lib/http.ts` feature services), and shared UI state (Zustand).
- Next.js BFF/middleware boundary (if needed for HTTP-only cookies or auth route protection) is `[PENDING CLARIFICATION]`.

## Architectural Decisions

Important choices are recorded in `DECISIONS.md`.

Do not silently change this architecture.
