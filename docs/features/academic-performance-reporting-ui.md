# Academic Performance & Reports UI

## Scope

Adds a performance and reporting workspace at `/performance`, linked from the existing Academics sidebar group. Sidebar navigation is organized into parent groups for Students, Attendance, Academics, Teaching & Learning, Examinations, Finance, and Institute & Team; learning setup links sit with their relevant parent group. The page provides Overview, Subject Analysis, Student Performance, and Reports views. Course, batch, and subject filters use selectable cards when fewer than six choices exist; longer lists use the shared select control. Date range is used because BE-13 does not expose academic term filtering.

## Data and behavior

All displayed figures come from the BE-13 academic reporting API and existing course, batch, and subject endpoints. Reports include a performance summary, a comparison of two to five selected batches, a subject report, and a selected student's report. CSV export is generated from the fetched report response.

BE-13 reports only finalized lecture attendance and officially published examination results. It does not provide score-band distribution, historical performance trends, top/lowest scores, or an academic term filter. Online competitive attempts and practice test attempts are not included in official examination aggregates. No sample values are shown for these unsupported metrics.

## Verification

Run feature-scoped ESLint, TypeScript, and the production build. Open `/performance` in the authenticated local CRM and confirm the Academics navigation link, date/course/batch filters, report views, and empty/error states. No data mutations are part of this workspace.
