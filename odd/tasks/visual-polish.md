# Visual polish: admin panel and storefront

## Objective
Make the admin panel and the public store feel polished: micro-interactions, animations, transitions, and clear hover, focus and loading states. Add a seasonal Christmas tone to the storefront.

## Scope and constraints
- Presentation only: no changes to server actions, data, schema, checkout or payment logic.
- Existing UI copy is Spanish; keep it.
- Respect `prefers-reduced-motion` (globally enforced in `globals.css`; snowfall hidden too).
- Work on branch `feat/visual-polish`. No push or deploy without the owner's confirmation.

## Verification
- TDD mode: strict per project instructions; runner Vitest. New pure logic gets tests; CSS-only changes are verified visually.
- Run lint, typecheck, tests and build; check storefront and admin screens in a browser.

## Tasks
- [x] VP-01 — Admin: shared pending-aware `SubmitButton` (spinner + disabled + `aria-busy` while a server action runs), route loading skeletons, and `admin-polish.css` (page entrance, nav hover/active indicator, stat cards with icons, table row hover, focus rings, input focus, button press, status pills). Route: direct inline.
- [x] VP-02 — Storefront: sticky blurred header, cart badge bump, add-to-cart confirmation, product card second-image hover, scroll reveal (`animation-timeline: view()` progressive enhancement), drawer item entrance, focus-visible rings, tab/button transitions, product page skeleton. Route: direct inline.
- [x] VP-03 — Christmas theme: `getSeasonalTheme` (Nov 20 – Jan 6, America/Santiago; `NEXT_PUBLIC_SEASONAL_THEME=christmas|off` override), snowfall, garland lights, Santa hat on the logo, festive accents and hero copy. Store pages only. Route: direct inline.

## Evidence
- Typecheck clean, ESLint clean, Vitest 9 files / 30 tests passed, `next build` succeeded (all routes dynamic, so the season is evaluated per request).
- TDD note: tests for `SubmitButtonView` and `getSeasonalTheme` were written before running, but the implementation landed before a RED run was observed; GREEN observed.
- The repo folder lives in iCloud-synced Documents and `node_modules` files were evicted ("dataless"), so checks ran on a local copy with a fresh `pnpm install --frozen-lockfile`.
- Browser check: storefront home, catalog, cart drawer, product page and an uncommitted admin preview with mock data (admin login needs real credentials, not used).
- Not pushed, not deployed.
