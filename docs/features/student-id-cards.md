# Student ID Card Management and Printing (FE-01, FE-02)

Status: Implemented in the CRM with documented API limitations. Automated checks and live preview were verified; physical printer output remains unverified.

## API contract and boundaries

- Uses `docs/api/students.md` BE-03. The backend token in `card.card_token` is the only value encoded in Code 128 or QR. Reprint preserves the token; replace and revoke are separate, confirmed lifecycle actions.
- Student listing supports server-side search, student status, and pagination (limit up to 100). The UI uses 20 rows per page and retains selections while paging. Card history is fetched only for visible students because there is no institute-wide card list/status endpoint.
- Bulk issue is atomic per backend request and capped at 100 unique students. The UI sends sequential groups of up to 100 and reports completed cards plus the next failed request; a multi-request operation is not atomic.
- Current institute PATCH settings strictly allow `academic`, `communication`, `reminders`, and `operations`. There is no card-format setting. The CRM defaults to Code 128 and exposes QR / Code 128 + QR per page session; this preference is not shared across receptionists.
- Student list has no branch, batch, or roll-number filters. The card API has no branch/batch card-status list and no bulk-read endpoint. The UI does not send invented filters or fetch all student pages to simulate them.
- Scanner resolve accepts the exact token for an active card and active student. There is no scanner/attendance terminal in this feature.

## Frontend behavior

- `/id-cards` appears in the sidebar behind student profile read/manage authorization.
- Search, supported status filters, and server pagination are provided. Visible card status is shown per student. Cross-page selections persist; issuance is allowed only for students whose card state has been read and who have no active card.
- The reusable CR80 layout is used for preview and individual/A4 bulk print. Missing photos use initials; failed photo/logo loads are hidden or fall back. Code 128, QR, or both encode only the active backend token.
- Existing active cards open in a dialog with preview, print, replace, and revoke actions. Reprint does not create a record. Replace warns that the old token immediately stops working; revoke requires a reason and confirmation.
- Issued students are labelled `Issued`; selecting only students who already have cards shows an explicit reprint/replace explanation and disables issuance. Mixed selections report how many issued students will be skipped.
- Student profile includes a shortcut into ID Cards with the name search prefilled.

## Verification

| Check | Evidence | Result |
|---|---|---|
| TypeScript and production build | `npx tsc --noEmit`; `npm run build -- --webpack` | PASS |
| Focused lint | ESLint on changed feature, navigation and profile files | PASS |
| Full lint | `npm run lint` reports the existing `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40` | BLOCKED by unrelated existing error |
| Issuance chunking | 2 focused tests cover stable ID ordering, 100-card maximum, empty input and invalid batch size | PASS |
| Live CRM student/card data | `/id-cards` loaded authorized local data; an issued card opened with backend student, institute and active token | PASS |
| Live card dialog and already-issued feedback | `View card` opened the CR80 preview and actions; selecting an issued card showed `Card already issued` guidance | PASS |
| Card previews | Live Code 128 barcode and QR output were visible; QR layout was tightened to fit within CR80 | PASS |
| Browser print | Print/reprint button invoked the page print flow. Embedded browser did not expose a print dialog or rendered print sheet | BLOCKED for printer output |
| Issue / replace / revoke mutations | Not run against live records; these change scanner credentials | NOT RUN |
| Branch/batch/roll filters and shared institute format | No matching documented API fields/routes | BLOCKED by API contract |

## Dependencies

`jsbarcode` renders Code 128 and `qrcode.react` renders QR from the backend token.
