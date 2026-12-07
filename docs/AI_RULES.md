# AI Rules

These are non-negotiable project constraints. This file is loaded for every task.

## Read Order

For every task:

1. Read `AI_RULES.md` and `STATE.md`.
2. Validate the current branch, working tree, and `STATE.md` against the actual repository.
3. Classify the task.
4. Load only the minimum additional context required by `WORKFLOW.md`.
5. Read the relevant feature document before modifying feature code.
6. For foundation/architecture work, load the relevant project, architecture, decisions, and implementation context.

`STATE.md` is a navigation snapshot, not an authority over the repository.

## Document Authority & Conflict Resolution

When project information conflicts, use this precedence:

1. Current user instruction, subject to Protected Change gates.
2. Approved decisions in `DECISIONS.md`.
3. `AI_RULES.md`.
4. `ARCHITECTURE.md`.
5. `PROJECT.md`.
6. `features/<name>.md`.
7. `DESIGN.md`.
8. `STATE.md`.
9. `CHANGELOG.md`.
10. Existing implementation when documentation is stale or incomplete.
11. AI inference only where the uncertainty rules allow it.

A user request may require changing a lower-level rule, but Protected Changes still require the approval process.

If documentation and code disagree, identify the difference and resolve it; do not silently overwrite either.

## Standard Foundation

See `ARCHITECTURE.md` → Standard Foundation for the full stack.

## Architecture

See `ARCHITECTURE.md` for data flow and state ownership.

Non-negotiable:

- Pages/components must not call Axios directly.
- Do not duplicate server state in Zustand without a documented reason.



## Design References

Design assets live at `design/`. Written rules live at `docs/DESIGN.md`.

Before implementing UI:

1. Check `docs/DESIGN.md` exists and is configured.
2. Check `design/screens/` for a matching reference.
3. Require a reference for pixel-accurate reproduction or a new visual pattern.
4. Existing design-system compositions may be built without a new reference unless the user or `DESIGN.md` requires one.

Do not invent visual rules.

## Reuse

- Reuse existing components, features, schemas, hooks, stores, utilities, and infrastructure.
- Reuse `lib/http.ts` for API requests.
- Reuse existing Zod schemas when the shape matches.
- Do not create duplicate HTTP clients.
- Do not add a library when an existing capability solves the problem.



## Protected Changes

Human approval is required before:

- Changing project structure
- Changing shared store fields
- Changing shared data contracts
- Changing established architecture
- Replacing foundation technology
- Adding a duplicate capability/library
- Adding a major cross-cutting dependency
- Reversing an important decision
- Introducing a breaking cross-feature change
- Changing authentication/security boundaries
- Changing persistence or database contracts with cross-feature impact

See `WORKFLOW.md` for the approval process.

## Impact Check

Before changing shared infrastructure, shared contracts, authentication, persistence, project structure, or another feature's public surface:

1. Identify consumers.
2. Identify cross-feature effects.
3. Determine migration/compatibility requirements.
4. Reclassify if impact exceeds current scope.
5. Obtain approval when Protected.

## Foundation Bootstrap

- Inspect the current project before changing it.
- Preserve valid existing configuration.
- Create only required directories/files.
- Install only dependencies required by `ARCHITECTURE.md`.
- Resolve compatible versions against the project's Next.js version.
- Validate the foundation.
- Do not implement product-specific features.

## Existing Features

- Do not modify a finished feature while working on another feature unless required.
- Do not rewrite working code unnecessarily.
- Do not perform unrelated refactoring.

## Decisions

If an existing decision appears wrong:

1. Do not silently replace it.
2. Identify the problem.
3. Explain the proposed change and impact.
4. Obtain approval when required.
5. Record the new decision in `DECISIONS.md`.

Never rewrite old decisions.

## Scope

Do not:

- Add unrequested features.
- Refactor unrelated code.
- Change finished functionality without reason.
- Introduce unnecessary abstractions.
- Add decorative complexity without value.

## Uncertainty

Never hide a material assumption.

Ask before proceeding when missing information affects:

- Shared data contracts/store fields
- Authentication/security boundary
- Acceptance criteria
- Architectural pattern
- External service credentials/endpoints/data shapes
- API route pattern when unclear

Infer and document when:

- It is a UI detail, filename, or implementation order.
- The decision is isolated to one feature.
- A reversible reasonable default exists.

## Naming & File Conventions

Filesystem:

- Application files and folders use kebab-case.
- Next.js reserved files use framework-defined names.
- System documentation uses UPPERCASE.md.
- Feature documentation uses kebab-case.md.

Code:

- React components/types/classes: PascalCase.
- Functions/variables/hooks: camelCase.
- Hooks start with `use`.
- True constants may use UPPER_SNAKE_CASE.

Suffixes:

- \*.store.ts
- \*.schema.ts
- \*.types.ts
- \*.test.ts[x]
- \*.spec.ts for E2E

Do not mix naming styles within a project.

## Verification

Never claim something was verified unless it was actually checked. See `WORKFLOW.md` for the full verification process.
