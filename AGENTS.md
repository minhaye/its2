# Coding-agent guidance

## Goals and scope
- Help students demonstrate experience, identify skill gaps, and take useful next
  steps toward internships; do not reduce the product to passive information/CRUD.
- Preserve all five MVP groups: portfolios/achievements/skill visualization;
  company/internship search; student-company matching; applications/scouting;
  profile-based company recommendations.
- At the Phase 1 baseline, the app was a student-only browser-local demo, not
  secure multi-user software. Inspect the current code and Git state before
  assuming what has or has not been implemented.

## Architecture and ownership
- Retain React, TypeScript, Vite, React Router, existing CSS, Vitest/Playwright,
  package-lock.json, Node >=22.12.0, and the WASM Rollup alias/override.
- Target backend: Supabase Data API, PostgreSQL, Auth, RLS; optional Storage.
  No Next.js, Redux, Express, custom backend, or unnecessary dependency changes.
- Use `docs/MVP_SPEC.md` as the current product specification for Team A.
  Refer to `docs/PHASE2_DEVELOPMENT.md` for existing technical guidance only
  where compatible with this specification and the latest user-approved decisions.
  Add feature-local modules only as needed; keep working pages/imports intact.
- Keep shared App/routes/types/components/locales/dependencies and migrations
  consistent across all 17 MVP tasks; do not treat each feature as a separate demo.
  Future client: `src/lib/supabase.ts`; do not create infrastructure without scope.
- Keep main stable; use feature branches, PRs and basic teammate review. The owner
  invites collaborators manually. Branch protection, rulesets, automated CI and
  complex approval policies are not required now; do not introduce them by default.
  This lightweight Git policy does not relax application Auth, authorization or RLS.
- Preserve `migration/original.html` and `scripts/extract-legacy.mjs`: active build
  inputs. Never hand-edit `src/generated/`. No mass moves or historical-source deletion.

## Security and UI
- Never read, hash, copy, overwrite, log, or expose existing local environment secrets.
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

## Phase 2 product specification and centralized implementation
- Read `docs/MVP_SPEC.md` before planning or implementing MVP work. It is an
  exact transcription of Team A's latest provided Excel task titles and column L
  (details). The latest explicit user decisions take precedence over older plans.
- One designated implementer and their coding agent implement and integrate the
  entire MVP. The original spreadsheet task owners retain their documentation,
  review, testing and acceptance responsibilities; do not assume separate coding
  branches or wait for another task owner to implement a dependency.
- Preserve Task IDs 01–17 and the five MVP groups. Task 01 was confirmed complete
  and merged; verify the current baseline rather than redo it. Do not infer the
  implementation status of Tasks 02–17 from the spreadsheet's progress cells.
- Build in dependency order as appropriate for a single integrated implementation.
  Keep one shared data model, skill evidence rule and matching implementation.
  The two roles must interact through real shared data and authorization, not
  disconnected demos, hard-coded scores or browser-local mock state.
- Do not silently change explicit requirements, including the matching formula,
  application/scout states and messaging conditions. If a material requirement is
  ambiguous or conflicts with existing technical guidance, record the ambiguity
  and ask the implementer for a decision before making an incompatible change.
  For minor reversible implementation details, use a simple MVP-friendly choice
  and record it when relevant to review. Do not add features outside MVP scope.

## Mandatory development logging
- Maintain `docs/DEVELOPMENT_LOG.md` as a persistent, concise Markdown record.
  Read existing relevant entries before starting work. Use Task IDs 01–17, and
  include all affected task IDs for cross-feature issues.
- Record actual significant issues when discovered, including requirements gaps,
  conflicting specifications, blockers, integration or data/authorization bugs,
  meaningful test failures, deployment problems and important design changes.
  Record significant issues even if fixed in the same session. Do not log every
  trivial syntax error or routine debugging step. Do not invent issues to fill
  every spreadsheet row; if no significant issue occurred, state that in the
  session summary only.
- For each issue use a unique ID, actual discovery date, related task IDs, factual
  problem, confirmed or suspected cause (or unknown), countermeasure, status,
  responsible role/person if actually assigned, and target date if agreed.
  Record resolution date and verification evidence only after actual verification.
  Keep unresolved entries open, and update the same entry rather than duplicate it.
  Preserve history of changes and decisions. Use actual dates (YYYY-MM-DD, UTC+07).
- Write findings as work progresses, especially before a major fix or context
  handoff. Before every session ends or is handed off, update the issue register
  and session summary with task IDs, implemented behavior, changed files, exact
  tests/results, remaining work, blockers and decisions awaiting confirmation.
- Distinguish implemented, verified, blocked and not verified. Never fabricate
  causes, results, deadlines, completion percentages or evidence. Do not mark a
  task complete solely because code was generated or the build passed. Record
  evidence for later human review of Excel columns N (progress), O (problem,
  cause, countermeasure), and P (memo); do not edit the workbook yourself.
- Use concise factual entries in English or Vietnamese, suitable for later
  Vietnamese spreadsheet summaries. Do not record credentials, tokens, secrets,
  sensitive personal data or unsanitized logs. Logging does not authorize remote
  actions, access to secrets, or changes outside the requested scope.
