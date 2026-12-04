# Coding-agent guidance

## Goals and scope
- Help students demonstrate experience, identify skill gaps, and take useful next
  steps toward internships; do not reduce the product to passive information/CRUD.
- Preserve all five MVP groups: portfolios/achievements/skill visualization;
  company/internship search; student-company matching; applications/scouting;
  profile-based company recommendations.
- The current app is a student-only browser-local demo, not secure multi-user software.

## Architecture and ownership
- Retain React, TypeScript, Vite, React Router, existing CSS, Vitest/Playwright,
  package-lock.json, Node >=22.12.0, and the WASM Rollup alias/override.
- Target backend: Supabase Data API, PostgreSQL, Auth, RLS; optional Storage.
  No Next.js, Redux, Express, custom backend, or unnecessary dependency changes.
- Follow `docs/PHASE2_DEVELOPMENT.md` for proposed contracts and feature boundaries.
  Add feature-local modules only as needed; keep working pages/imports intact.
- Coordinate shared App/routes/types/components/locales/dependencies and migrations.
  Future client: `src/lib/supabase.ts`; do not create infrastructure without scope.
- Keep main stable; use feature branches, PRs and basic teammate review. The owner
  invites collaborators manually. Branch protection, rulesets, automated CI and
  complex approval policies are not required now; do not introduce them by default.
  This lightweight Git policy does not relax application Auth, authorization or RLS.
- Preserve `migration/original.html` and `scripts/extract-legacy.mjs`: active build
  inputs. Never hand-edit `src/generated/`. No mass moves or historical-source deletion.

## Security and UI
- Never read, overwrite, log, or expose existing local environment secrets.
  `.env.example` is placeholders only. All `VITE_*` values are public bundle inputs;
  never use service-role/secret keys or database passwords there.
- Derive real ownership from Auth UUIDs; enforce authorization via RLS/grants and
  server constraints, not routes, hidden controls, localStorage, or supplied roles.
- Do not automatically import browser demo data into real accounts.
  Keep real personal data out of demo/test fixtures; isolate mutation tests.
- Retain and improve the Phase 1 visual style and Japanese/Vietnamese switching.
  New UI needs both locales, preserved form drafts, and loading/empty/error states.
  Do not implicitly translate user-authored content.

## Execution and reporting
- Read relevant code/configuration and Git status before editing; preserve working
  features and existing user changes. No unrelated refactoring or scope expansion.
- Inspect scripts before execution. Run build and relevant tests; run extraction/build
  commands sequentially. Browser prerequisite: `npx playwright install chromium`.
- Never weaken/delete tests to conceal failures. Report exact results, blockers,
  unverified behavior, changed files, and manual follow-up; do not claim untested success.
- Do not commit, push, merge, force-push, deploy, provision services, modify GitHub
  permissions/settings, or perform other remote mutations without explicit authorization.
  Never reset/discard someone else's work or modify the MVP workbook without request.
