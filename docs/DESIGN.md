# Design System

> Visual specification for **StudentConnect CRM** — a modern, minimal, data-dense multi-tenant SaaS ERP built with Next.js App Router, Tailwind CSS v4, and shadcn/ui (`base-nova` / `@base-ui/react`).

## Design Mode & Reference

- **Mode:** Custom SaaS ERP (`shadcn/ui` `base-nova` style)
- **Layout Reference:** shadcn/ui `sidebar-07` (fixed sidebar + standard icon rail + header trigger)
- **Theme:** Light / Dark / System via `next-themes` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`)
- **Fonts:** `Geist` (`--font-geist-sans`) & `Geist_Mono` (`--font-geist-mono`) via `next/font/google`
- **Icons:** `lucide-react`
- **Notifications:** `sonner` (`components/ui/sonner.tsx`)
- **Component Library:** `shadcn/ui` (`components/ui/`) + shared CRM compositions (`components/shared/` & `components/layout/`)

---

## 1. Semantic Color System (OKLCH CSS Variables)

Never hardcode hex/rgb colors in UI components. Always use semantic Tailwind tokens backed by `app/globals.css` CSS variables so Light, Dark, and System modes stay consistent.

### Core Surface & Action Tokens

| Role | Tailwind Class | Light (`:root`) | Dark (`.dark`) | Usage |
| --- | --- | --- | --- | --- |
| Background | `bg-background` | `oklch(1 0 0)` | `oklch(0.175 0.004 286)` | Inset content panel & primary surfaces |
| Foreground | `text-foreground` | `oklch(0.21 0.006 285)` | `oklch(0.97 0 0)` | Primary text & headings |
| Primary | `bg-primary text-primary-foreground` | `oklch(0.21 0.006 285)` | `oklch(0.97 0 0)` | Primary CTAs & active emphasis |
| Secondary | `bg-secondary text-secondary-foreground` | `oklch(0.967 0.002 286)` | `oklch(0.25 0.006 286)` | Secondary actions & subtle fills |
| Muted | `bg-muted text-muted-foreground` | `oklch(0.967 0.002 286)` | `oklch(0.25 0.006 286)` | Table headers, subtle backgrounds, helper text |
| Accent | `bg-accent text-accent-foreground` | `oklch(0.967 0.002 286)` | `oklch(0.25 0.006 286)` | Hover & active menu/row states |
| Destructive | `bg-destructive/10 text-destructive` | `oklch(0.577 0.245 27.325)` | `oklch(0.704 0.191 22.216)` | Errors, validation failure, destructive actions |
| Border / Input | `border-border` / `border-input` | `oklch(0.925 0.004 286)` | `oklch(1 0 0 / 9%)` (`14%` input) | Hairline borders, table rules, form inputs |
| Card | `bg-card text-card-foreground` | `oklch(1 0 0)` | `oklch(0.205 0.005 286)` | Section cards, stat tiles, panels |
| Popover | `bg-popover text-popover-foreground` | `oklch(1 0 0)` | `oklch(0.22 0.005 286)` | Dropdowns, tooltips, select menus, toasts |
| Brand / Ring | `bg-brand` / `ring-ring` | `oklch(0.66 0.16 150)` | `oklch(0.74 0.16 150)` | Emerald brand accent, focus rings, active nav |
| Sidebar | `bg-sidebar text-sidebar-foreground` | `oklch(0.967 0.002 286)` | `oklch(0.135 0.004 286)` | Inset shell backdrop & mobile drawer |

### Ambient Shell & Chart Tokens

- **`--canvas`**: Soft radial brand & blue glow over neutral base on `body` behind the inset sidebar shell.
- **`--chart-1` .. `--chart-5`**: Ordered categorical/metric palette (`150` emerald, `255` blue, `75` amber, `25` coral, `295` violet).

### Semantic Status Colors (`StatusBadge` & Alerts)

Use tinted semantic badges for status indicators across CRM tables and banners:

- **Success:** `bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300` (`Active`, `Available`, `Converted`, `Paid`)
- **Warning:** `bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300` (`Contacted`, `Partial`, `Pending`, `On leave`, `Maintenance`)
- **Info:** `bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300` (`Upcoming`, `New`, `In use`)
- **Danger:** `bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300` (`Overdue`, `Lost`)
- **Neutral:** `bg-muted text-muted-foreground` (`Completed`, `Inactive`)

---

## 2. Typography

- **Sans:** `var(--font-geist-sans)` (`Geist`, configured via `next/font/google` in `app/layout.tsx`)
- **Mono:** `var(--font-geist-mono)` (`Geist_Mono`, for IDs, codes, receipt numbers, tabular metrics)
- **Numeric alignment:** Use `tabular-nums` for currency amounts, counts, percentages, and table numeric columns.

### Compact CRM Scale

| Role | Class | Size | Weight | Line Height | Usage |
| --- | --- | --- | --- | --- | --- |
| **Page Title (`h1`)** | `text-2xl font-semibold tracking-tight` | 24px | 600 | 1.3 | Top `PageHeader` heading |
| **Section / Dialog Title** | `text-base font-medium` / `text-lg font-semibold` | 16–18px | 500–600 | 1.4 | `CardTitle`, `SectionCard`, Dialog titles |
| **Stat / KPI Value** | `text-2xl font-semibold tabular-nums` | 24px | 600 | 1.2 | Dashboard & summary KPI tiles |
| **Body** | `text-sm` | 14px | 400 | 1.5 | Default CRM body, table cells, descriptions |
| **Label / Control** | `text-sm font-medium` | 14px | 500 | 1.4 | Form labels, buttons, nav links |
| **Caption / Meta** | `text-xs text-muted-foreground` | 12px | 400–500 | 1.5 | Table headers, group labels, timestamps, badges |

---

## 3. Spacing & Border Radius

### Spacing Scale (Compact Data-Dense CRM)

| Token | Value | Tailwind Class | Usage |
| --- | --- | --- | --- |
| **micro** | 4px | `gap-1` / `p-1` | Icon-to-text gap, tight metadata |
| **compact** | 8px | `gap-2` / `p-2` | Action clusters, form field label-to-input |
| **card** | 12–16px | `gap-4` / `p-4` | `Card` (`--card-spacing: 16px`, `size="sm"` `12px`), grid gaps |
| **page** | 16–24px | `gap-6` / `p-4 md:p-6` | Main CRM `<main>` container padding & vertical section rhythm |
| **section** | 32px | `gap-8` / `p-8` | Standalone landing/auth/showcase spacing |

### Border Radius (`--radius: 0.625rem` / `10px`)

| Token | Computed | Tailwind Class | Elements |
| --- | --- | --- | --- |
| `--radius-sm` | 6px | `rounded-sm` | Checkboxes, small badges, table row highlights |
| `--radius-md` | 8px | `rounded-md` | Small buttons, menu items, inline controls |
| `--radius-lg` | 10px | `rounded-lg` | Default buttons, inputs, select triggers, table containers, sidebar buttons |
| `--radius-xl` | 14px | `rounded-xl` | Cards (`Card`), inset main panel (`SidebarInset`), dialogs |
| Full | 9999px | `rounded-full` | Avatars, status dots, pills (`rounded-4xl` on `Badge`) |

---

## 4. Layout & Application Shell (`sidebar-07`)

The CRM workspace uses the **shadcn/ui `sidebar-07` shell layout**:

```text
┌──────────────────┬────────────────────────────────────────┐
│ InstituteSwitch  │ Header (trigger | page title | tools)  │
│ QuickCreate      ├────────────────────────────────────────┤
│ Navigation       │                                        │
│ Students         │  <main> (scrolls independently,        │
│ Attendance       │   p-4 md:p-6, gap-6)                   │
│ ...              │                                        │
│ Settings         │  PageHeader -> KPIs -> Cards / Tables  │
│ Trial status     │                                        │
└──────────────────┴────────────────────────────────────────┘
```

- **Shell height:** `h-svh overflow-clip` on `SidebarProvider` so only `<main>` scrolls (`overflow-y-auto overscroll-contain`), keeping `<AppHeader />` fixed at the top.
- **Sidebar & Collapse:** `<Sidebar variant="sidebar" collapsible="icon">` stays flush to the left edge. Collapsed desktop mode uses the standard icon rail with tooltips; it never groups icons in a floating bubble or opens submenu popovers.
- **Header alignment:** `h-14 shrink-0 items-center gap-2 border-b px-4` keeps the sidebar trigger, page title, notifications, theme, and account menu on one fixed row.
- **Standalone routes** (`/`, `/design-system`, future auth screens): Centered container (`max-w-6xl mx-auto px-4 md:px-8`) with clean surface contrast and theme controls.

---

## 5. Responsive & Mobile Rules

| Breakpoint | Prefix | Width |
| --- | --- | --- |
| Mobile | default | `< 768px` |
| Tablet | `md:` | `≥ 768px` |
| Desktop | `lg:` | `≥ 1024px` |
| Wide | `xl:` | `≥ 1280px` |

- **Sidebar:** Automatically transforms to a `Sheet` slide-over drawer on mobile (`< 768px`).
- **Multi-column forms & KPI grids:** Collapse to 1 column on mobile (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`).
- **Data tables:** Wrap in horizontal scroll containers (`overflow-x-auto`) or switch to compact card/list views on narrow viewports.
- **Filter bars:** Stack cleanly or move secondary filters into a filter `Sheet` / `DropdownMenu` on mobile.
- **Touch targets:** Keep interactive mobile actions comfortable (minimum `h-9`/`44px` hit areas on mobile triggers).

---

## 6. Component Standards (`base-nova`)

Prefer native `shadcn/ui` primitives in `components/ui/` over custom UI widgets.

### Buttons (`components/ui/button.tsx`)

- **Variants:** `default`, `secondary`, `outline`, `ghost`, `destructive`, `link`
- **Sizes:** `xs` (`h-6`), `sm` (`h-7`), `default` (`h-8`), `lg` (`h-9`), `icon` (`size-8`), `icon-sm` (`size-7`), `icon-lg` (`size-9`)
- **Interaction:** `focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50`, `disabled:opacity-50`

### Inputs & Form Controls (`components/ui/input.tsx`, `select.tsx`)

- **Height & Radius:** `h-8 rounded-lg border-input` (`md:text-sm`)
- **States:** Default, Focus (`ring-3 ring-ring/50`), Disabled (`opacity-50 bg-input/50 cursor-not-allowed`), Invalid/Error (`aria-invalid:border-destructive aria-invalid:ring-destructive/20`)
- **Forms:** Built with React Hook Form + Zod; show clear inline field errors below invalid controls.
- **Small choice sets:** When a field has fewer than six available options, show the choices directly as radio cards or compact choice cards. Use a dropdown for six or more options.
- **Required fields:** Mark required labels with `*` and explain the marker once per form. Mark optional fields as `(optional)`. Validate on Continue/Save and show the message beside the field that needs attention.

### Cards, Tables, Dialogs & Dropdowns

- **Cards (`Card` / `SectionCard`):** `rounded-xl ring-1 ring-foreground/10` (clean hairline framing in both Light and Dark modes).
- **Tables (`Table` / `DataTable`):** `rounded-lg border` container, `bg-muted/50` header row, consistent horizontal cell padding, `tabular-nums` for numbers, `StatusBadge` for state columns.
- **Dialogs & Sheets:** `duration-200 ease-out` transitions; structured header, body, and sticky/aligned footer actions.
- **Dropdowns & Tooltips:** `bg-popover text-popover-foreground rounded-lg shadow-md` (light) + border separation (dark).

---

## 7. Motion & Elevation

- **Micro transitions:** `duration-150 ease-in-out` for hover/focus/input states.
- **Macro transitions:** `duration-200 ease-out` for sidebar collapse, sheets, dropdowns, and dialogs.
- **Reduced motion:** Respect `prefers-reduced-motion` (e.g., `motion-reduce:hidden` on decorative sweeps and skipping View Transitions animation in `ThemeToggle`).
- **Elevation:** Use subtle `shadow-sm` / `shadow-md` in Light mode and crisp `border-border` / `ring-foreground/10` separation in Dark mode.

---

## 8. Data States (Loading / Empty / Error / Success)

Every data-driven page or widget MUST handle all four states consistently:

1. **Loading:** Page/card-level `<Skeleton />` placeholders matching layout geometry; inline button spinners (`Loader2Icon animate-spin`) for mutations.
2. **Empty:** Clear icon in a muted container + concise explanation + primary CTA to create or reset filters.
3. **Error:** Clear error summary (`border-destructive/30 bg-destructive/5`) + actionable retry/recovery button.
4. **Success / Feedback:** Non-blocking `toast.success(...)` / `toast.error(...)` via `sonner` (`<Toaster />`).

---

## 9. AI Implementation Rules

Before implementing any UI:

1. Read this `docs/DESIGN.md`.
2. Reuse existing primitives in `components/ui/`, `components/shared/`, and `components/layout/` before creating new ones.
3. Use semantic OKLCH CSS tokens only—never hardcode hex colors.
4. Implement all four data states (Loading, Empty, Error, Success) and mobile transformations.
5. Verify both Light and Dark (plus System) theme rendering and keyboard focus states.
