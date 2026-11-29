# Store contact phone

## Objective
Let administrators edit the store's contact phone and let shoppers call it from the storefront.

## Scope and decision
Use the existing WhatsApp setting as the shared contact number. No schema change, live data writes, deploy, or use of remote account sessions. Do not hardcode the phone supplied in conversation or show the dummy fallback as a real number. Existing UI copy is Spanish.

## Verification
Strict TDD is enabled by AGENTS instructions; runner is `corepack pnpm test` (Vitest). Observe focused RED then GREEN and refactor as needed. Run lint, tests, and build as available; report environmental failures. No production smoke test for an unpublished change.

## Tasks
- [x] CP-01 — Clearly label the phone in admin, render a visible accessible tel link for a valid configured number, and suppress missing/placeholder numbers. Add tests and document use alongside the behavior. Route: delegated direct (4+ relevant files and multiple non-trivial changes). Forecast: fewer than 400 authored changed lines; default ask-on-risk delivery strategy; no PR/push requested.

## Evidence
- Base: `13d5031`. Public/remote writes are out of scope.
- RED: focused Vitest failed because the helper did not exist. GREEN: focused 3/3; full Vitest 5/5; targeted ESLint passed. Full lint and typecheck did not complete in this environment; build not run (would fetch Google Fonts). Deployment not authorized.
