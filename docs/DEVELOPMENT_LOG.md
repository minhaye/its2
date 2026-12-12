# YIS MVP Phase 2 — Development log

This is the ongoing evidence log for Team A, maintained by the coding agent under `AGENTS.md`. Use Task IDs from `docs/MVP_SPEC.md`. Record actual findings only. The original spreadsheet is maintained by the team, not by the coding agent.

## Baseline (handoff)

- Task 01: confirmed complete by the project owner; the supplied audit shows merge commit `d8a1300` on `main`. This is historical handoff information, not a new test run.
- Tasks 02–17: actual implementation and verification status must be established from current code and tests. No new issue, test result, or completion claim is prefilled.

## Issue register

No entries have been added by this handoff package. Add real issues below as they arise, including significant issues fixed in the same session. Preserve issue IDs and history. The template is not an actual issue.

<!--
### ISSUE-001 — [Short factual title]
- Related task IDs: [01–17; include all affected tasks]
- Date discovered: [YYYY-MM-DD, UTC+07]
- Problem: [Observed behavior or specific requirement conflict; expected vs actual where relevant]
- Cause: [Confirmed / Suspected / Unknown; explanation and evidence]
- Countermeasure: [Planned or actual action; distinguish the two]
- Responsible person/role: [If actually assigned; otherwise unassigned]
- Target date: [If agreed; otherwise not set]
- Status: [Open / In progress / Resolved]
- Resolution date: [Actual date, or not yet resolved]
- Verification and results: [Exact command/test/reproduction or evidence; not verified if applicable]
- History / follow-up: [Dated updates, remaining issues, decision approval if relevant]
-->

### ISSUE-001 — Deployment guide omitted the hardening migration
- Related task IDs: 02, 03, 17
- Date discovered: 2026-12-12
- Problem: `docs/DEPLOYMENT_AND_USER_GUIDE.md` §2 listed only the two `20261209*` migrations. Following it on a new Supabase project would skip `20261212000100_phase2_hardening.sql` (spec-aligned scout/application/conversation rules, notification links, atomic RPCs, avatar/logo columns), which the frontend depends on.
- Cause: Confirmed. The guide was not updated when the hardening migration was added.
- Countermeasure: Actual. §2 now lists all four migrations in order, including the new `20261212000200_phase2_party_checks_local_date.sql`, and explains how to run `supabase/tests/rls_security.sql` and read its result.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved (documentation)
- Resolution date: 2026-12-12
- Verification and results: The guide was checked against `supabase/migrations/`. The four migrations applied in this order without error to local PostgreSQL 16 with a Supabase shim (see ISSUE-004). Not verified on a real Supabase project.
- History / follow-up: none.

### ISSUE-002 — Applications, scouts and candidate list stale after a notification (Supabase mode)
- Related task IDs: 12, 13, 14
- Date discovered: 2026-12-12
- Problem: The 20 s inbox poll refreshed only notifications and conversations. Applications and scouts refreshed only on window focus, and a company's visible-student list never refreshed after login. Opening a "new application", "status changed" or "scout replied" notification in the same tab could show the old status or miss the new application. A student who registered after the company logged in could appear as a raw ID.
- Cause: Confirmed by code reading (`src/state/AppContext.tsx`, `refreshInbox` / `refreshActivity`). Not visible in demo mode, because switching accounts reloads all data.
- Countermeasure: Actual.
  - `refreshInbox` detects new notification IDs and then calls `refreshActivity`.
  - In Supabase mode, `refreshActivity` also refetches `listVisibleStudents()` for company users.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved in code; Supabase-mode behavior not verified
- Resolution date: not yet verified
- Verification and results: Demo-mode suites pass (see session summary). Not verified against a real Supabase project.
- History / follow-up: Verify with two browsers (student and company) after deployment (ISSUE-011).

### ISSUE-003 — Company candidate search did not meet Task 11 ①④⑤⑥
- Related task IDs: 11, 09, 07
- Date discovered: 2026-12-12
- Problem: `src/pages/company/CompanyCandidates.tsx` had these gaps:
  - The listing selector offered draft, closed and expired listings, and `?internship=` accepted any ID.
  - There was no filter by internship conditions.
  - Candidate cards showed no matching reasons and no unmet conditions.
  - "Evidence" showed the student's first two projects, not the projects behind the matched skills.
  - Candidates without a score were treated as 0% instead of being listed separately.
  - There was no way to clear the filters.
- Cause: Confirmed. Incomplete implementation.
- Countermeasure: Actual. The page was rewritten:
  - Only open listings are offered (`isListingOpen`).
  - Search covers name, university, major, declared and project skills, and project titles.
  - Filters: minimum score, evidenced skills only, conditions satisfied, plus a clear-filters button.
  - `rankCandidates` lists candidates with insufficient data in a separate group.
  - Each card shows:
    - reasons;
    - matched skills, missing required skills and missing preferred skills;
    - evidence projects for the matched skills;
    - unmet conditions;
    - application and scout status;
    - links to the portfolio and to scouting. The scout link is hidden while a non-declined scout exists.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-12
- Verification and results: The Vitest company candidate flow passes. The Playwright E2E candidate step passes on desktop and mobile. Desktop and mobile screenshots were reviewed and showed no page errors.
- History / follow-up: none.

### ISSUE-004 — Validation trigger errors revealed other parties' activity
- Related task IDs: 03, 12, 13, 14
- Date discovered: 2026-12-12
- Problem: The SECURITY DEFINER BEFORE INSERT validation triggers on `scouts`, `conversations`, `practical_tasks` and `evaluations` run before RLS WITH CHECK, and they returned specific errors. A member of another company could therefore probe whether a student had scouts or applications with company A.
- Cause: Confirmed and reproduced locally. Company B's scout insert using company A's IDs returned `P0001: conflict: scout already exists for this student and internship` instead of a permission error.
- Countermeasure: Actual.
  - Migration `20261212000200_phase2_party_checks_local_date.sql` adds `trg_00_*` party-check triggers. They fire first because triggers run in name order, and they raise a generic `42501` error.
  - The trigger functions cannot be executed by clients.
  - `supabase/tests/rls_security.sql` section 15a now probes as a non-party and checks student isolation.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved (local verification only)
- Resolution date: 2026-12-12
- Verification and results:
  - With all migrations applied, `rls_security.sql` ended with `ALL RLS SECURITY ASSERTIONS PASSED`.
  - Negative control (a database without 0200): the suite failed with `FAIL: non-member scout probe gets a generic error (expected SQLSTATE 42501, got P0001: conflict: scout already exists for this student and internship)`.
  - Environment: Docker `postgres:16-alpine` with a local shim for the Supabase roles, `auth.users` and `auth.uid()`. This is not Supabase or GoTrue.
- History / follow-up: Re-run `rls_security.sql` on the real Supabase project (ISSUE-011).

### ISSUE-005 — Server deadline checks used the UTC date
- Related task IDs: 07, 12, 13
- Date discovered: 2026-12-12
- Problem: `validate_application_insert` and `validate_scout_insert` compared the deadline with `current_date`, which is the UTC date on Supabase, while the UI uses the local date. Between 00:00 and 07:00 (UTC+07), the server still accepted applications and scouts for listings the UI already showed as expired.
- Cause: Confirmed by code reading. The Supabase database timezone is UTC by default.
- Countermeasure: Actual. The same migration sets `timezone = 'Asia/Ho_Chi_Minh'` on both functions.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved (local verification only)
- Resolution date: 2026-12-12
- Verification and results: `rls_security.sql` asserts that `pg_proc.proconfig` contains `TimeZone=Asia/Ho_Chi_Minh` for both functions. It passed locally. Behaviour at the exact boundary time was not tested with a real clock.
- History / follow-up: none.

### ISSUE-006 — Scout form could send for a different listing than the one displayed
- Related task IDs: 13, 07, 14, 04
- Date discovered: 2026-12-12
- Problem: Company side (`CompanyScouts.tsx`):
  - A `?internship=` or `?student=` value that was not among the options stayed in state while the select showed the first option. The scout was then sent for a different listing, or rejected.
  - The listing dropdown included expired listings.
  - "Open chat" was shown for pending and declined scouts, where it always fails.
  - The `?id=` from notification links was ignored.
  - The default message and placeholder were hard-coded in Japanese.

  Student side (`Notifications.tsx`):
  - Accept and decline were not disabled while the request ran, so a double click showed an error after the success.
  - The `notif.scout_replied` title did not say whether the scout was accepted or declined.
- Cause: Confirmed by code review.
- Countermeasure: Actual.
  - Query values are accepted only if they are among the open options.
  - Only open listings are offered.
  - Added a match preview, plus duplicate and already-applied warnings that disable sending.
  - History is sorted newest first and highlights the `?id=` row.
  - Chat is offered only for accepted scouts.
  - The default message is localized.
  - Replies are guarded against double clicks.
  - Notification titles state the reply status.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-12
- Verification and results: Build, Vitest and E2E pass. Desktop and mobile screenshots of `/company/scouts` show the duplicate warning with the send button disabled, and no page errors.
- History / follow-up: none.

### ISSUE-007 — Company profile and listing management gaps
- Related task IDs: 07, 04
- Date discovered: 2026-12-12
- Problem:
  - There was no logo input (①).
  - The company profile page was blank when the company was missing or failed to load (Task 04 ⑦).
  - Published listings past their deadline had no expired marker (⑤).
  - A listing could be published with an empty or past deadline (③⑤).
  - Online listings still saved the hidden presentation date, which then produced a matching condition mismatch.
  - The public company page did not show released contact details (①).
- Cause: Confirmed by code review.
- Countermeasure: Actual.
  - Added a logo URL field with a preview and `isValidOptionalImageUrl` validation.
  - Added a page state with retry and a no-membership message.
  - Added a `DeadlineBadge`.
  - Publishing requires a deadline of today or later. New listings default to today + 30 days.
  - Online listings save empty presentation fields.
  - The company detail page shows the contact person and email when present.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-12
- Verification and results: Build, Vitest and E2E pass; the E2E creates a listing as company `sakura`. A mobile screenshot of `/company/internships` was reviewed.
- History / follow-up: none.

### ISSUE-008 — Sample data had no student without experience
- Related task IDs: 02, 05, 15
- Date discovered: 2026-12-12
- Problem: Task 02 ⑤ requires sample data that includes a student without experience. All four sandbox students had at least one project. `supabase/seed.sql` only checks the skill catalogue, because Auth users must be created through Supabase Auth.
- Cause: Confirmed.
- Countermeasure: Actual.
  - Added sandbox student `s5`: username `linh`, demo password `4444`. The student has declared skills only and no projects or achievements.
  - Added `s5` to the login directory.
  - Updated the guide's demo table.
  - Existing browsers keep their stored sandbox until "Reset data" is used.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved for demo mode. Sample accounts for Supabase mode remain a manual step (ISSUE-011).
- Resolution date: 2026-12-12
- Verification and results:
  - A desktop screenshot of `linh`'s home page shows the onboarding progress at 1/3, recommendations marked "partially meets", and missing-skill advice, with no page errors.
  - The Vitest, legacy and E2E results are unchanged (all pass).
- History / follow-up: none.

### ISSUE-009 — Smaller UX, i18n and notification gaps found in review
- Related task IDs: 04, 06, 12, 14, 15
- Date discovered: 2026-12-12
- Problem:
  - Company applications page (Task 04 ⑥, Task 14 ⑦, Task 12 ⑧):
    - wrong filter labels and description (an "all industries" label, a bare "—", the student-facing subtitle);
    - no `?id=` highlight;
    - no "reference only" note on the score.
  - Company notifications: only the 6 newest were reachable (Task 14 ⑥⑦).
  - Student home: the unread tile added pending scouts to unread notifications, unlike the nav badge (Task 14 ⑥).
  - Projects:
    - deleting a project did not say which skills lose their evidence (Task 06 ⑦);
    - applications silently hid attachments to deleted projects.
  - Companies could not reopen onboarding (Task 04 ④).
  - Recommendation cards did not show missing preferred skills (Task 15 ④).
  - Outside the spec: the evaluation form kept the previous student/listing pair's scores when the pair changed.
- Cause: Confirmed by code review.
- Countermeasure: Actual. Each item above was fixed:
  - Correct labels, `?id=` highlight and a reference note on the company applications page.
  - "Show all / show less" for company notifications, sorted unread first.
  - The home tile uses the same count as the nav badge.
  - The delete confirmation lists the skills that lose evidence.
  - Applications show "(deleted project)" for removed attachments.
  - A reopen-guide button and a "next actions" list on the company dashboard.
  - Missing preferred skills and an "Apply now" link on recommendation cards.
  - The evaluation form resets per pair.
  - Not changed: recommendation cards on the home page still show at most 3 reasons. The full list is on the matching detail page.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-12
- Verification and results: Build, Vitest, legacy and E2E pass (see session summary). Visual check by screenshot.
- History / follow-up: none.

### ISSUE-010 — Vitest fails when started from a lowercase drive path on Windows
- Related task IDs: 16
- Date discovered: 2026-12-12
- Problem: `npx vitest run` started in `d:\GitHub\its2` (lowercase drive letter, as opened by the editor) fails with "Vitest failed to find the runner". Started in `D:\GitHub\its2`, it passes.
- Cause: Suspected drive-letter case mismatch in module path resolution on Windows. Not investigated further.
- Countermeasure: Workaround only. Run tests after `Set-Location D:\GitHub\its2`. No code change.
- Responsible person/role: unassigned
- Target date: not set
- Status: Open (workaround)
- Resolution date: not yet resolved
- Verification and results: Reproduced in this session. The same suite passed 98/98 from `D:\`.
- History / follow-up: none.

### ISSUE-011 — Production deployment and real Supabase verification not done
- Related task IDs: 16, 17
- Date discovered: 2026-12-12
- Problem: This workspace has no production Supabase project and no Vercel deployment. Real Auth (GoTrue), cross-device sync and RLS through the Data API have not been exercised. Verification so far is demo mode in the browser plus local PostgreSQL with a shim.
- Cause: This needs the project owner's accounts and credentials. The coding agent is not authorized to provision services or deploy.
- Countermeasure: Planned, by the owner or implementer:
  1. Create the Supabase project.
  2. Apply the four migrations in order.
  3. Run `supabase/tests/rls_security.sql`.
  4. Configure the Vercel environment variables (publishable key only).
  5. Create synthetic demo Auth accounts.
  6. Re-run the P0 student and company flows on the URL on desktop and mobile.
- Responsible person/role: project owner / implementer (not formally assigned)
- Target date: not agreed. The spec asks for the URL to be ready before the 16/12 class (Task 17 ⑤).
- Status: Open (blocked on owner action)
- Resolution date: not yet resolved
- Verification and results: not verified
- History / follow-up:
  - 2026-12-12 (second session): partial substitute verification, still without real Supabase.
    - The four migrations were applied to local PostgreSQL 16 with the shim.
    - All 21 tables in `src/lib/database.types.ts` (Row, Insert, Update) were compared with `information_schema`: no mismatch. The comparator was checked with a negative control (a renamed column and a changed nullability were both reported).
    - The 6 RPC signatures, the status/enum values against the `CHECK` constraints, and the 26 seeded skill IDs against `src/features/skills/catalog.ts` all match.
    - `rls_security.sql` passed again.
    - A full local Supabase stack (Auth, PostgREST) was not started: downloading the Supabase CLI was blocked by the agent's tool permissions. The owner can allow it, or deploy as planned.

### ISSUE-012 — New theme layer broke the mobile shell and the next-action rows
- Related task IDs: 04
- Date discovered: 2026-12-12
- Problem: In the first build of the design refresh (`src/theme.css`), on phones (≤850px) the page content sat in a 252px-wide column with empty space beside it, and the "local demo" chip wrapped into a large blob in the header. On every screen size, next-action rows that held extra inline links (e.g. "...missing required skill: Figma") broke onto a separate line, and high-priority rows still showed the old orange left bar.
- Cause: Confirmed. `theme.css` loads after `styles.css` and redefined `.layout` columns and `.demo-chip` display without media queries, so it overrode the mobile rules in `styles.css` (same specificity, later wins). The action-list rule turned the first link into a padded block.
- Countermeasure: The 850px/550px blocks in `theme.css` re-assert the mobile layout, padding and chip rules; the chip no longer wraps. Action-list links stay inline and the row draws the chevron; the legacy `li.high` border colour is neutralised.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-12
- Verification and results: Screenshots after the fix (desktop 1440px and Pixel 7, `vi`) of the student home and the mobile login show full-width content, a one-line header and correctly wrapped action rows, with no page errors and no horizontal overflow. The Playwright suite, including the mobile drawer assertions, passed 6/6.
- History / follow-up: none.

### ISSUE-013 — Local machine low on memory: one build crash and one browser test aborted
- Related task IDs: 16
- Date discovered: 2026-12-12
- Problem: On this workstation, one `npm run build` exited with code 134 (native abort, no app error shown), and a full `npx playwright test` run failed one mobile test with `net::ERR_INSUFFICIENT_RESOURCES` on `page.goto`. A screenshot script hit the same browser error once.
- Cause: Suspected environment. Free physical memory was about 0.7–1.3 GB of 15.6 GB, taken by other programs on the machine (WSL, language servers, IDE windows). Not an app defect: no assertion failed.
- Countermeasure: Re-run. The build passed on the next attempt. The failed test passed alone, and then the full suite passed 6/6 with `--workers=1`. No code or test change.
- Responsible person/role: unassigned
- Target date: not set
- Status: Open (environment; watch for recurrence on other machines or in CI)
- Resolution date: not yet resolved
- Verification and results: Re-runs above; exact results in the 2026-12-12 design refresh session summary.
- History / follow-up: none.

### Decisions awaiting confirmation (recorded 2026-12-12, current behaviour kept)
- DEC-001 (Tasks 03 ⑤, 06 ⑥): Any self-registered company account can view student portfolios whose visibility is `companies`. There is no company verification step. Should this be accepted for the MVP?
- DEC-002 (Task 12 ③): A withdrawn application permanently blocks re-applying to the same listing, because of `unique(student_id, internship_id)`. Is that acceptable, or should re-applying after withdrawal be allowed?
- DEC-003 (Tasks 13 ⑥, 14 ①): A practical task can be sent after any scout, including pending or declined ones. Only messaging requires an application or an accepted scout. Should tasks require an application or an accepted scout?
- DEC-004 (Tasks 12, 13): The validation triggers raise errors in server or admin contexts (`auth.uid()` is null). An administrator therefore cannot correct application or scout rows directly. Is a dedicated admin procedure needed?
- DEC-005 (Task 16): `supabase/tests/rls_security.sql` is a plain SQL assertion script run with `psql` or the SQL Editor, not pgTAP, and there is no `supabase/config.toml`. Keep this approach?
- Design changes made on 2026-12-12 for review (Task 04 ①④⑤):
  - The sidebar navigation is grouped, with icons, and replaces the S01/C01 codes.
  - Below 850px the sidebar becomes an off-canvas drawer opened with ☰. Logout and data reset are inside the drawer.
  - Toasts close automatically: 5 s for success, 9 s for errors.
  - The mobile E2E now opens the drawer before logging out, and asserts that logout is hidden until it is opened.
- Design refresh made on 2026-12-12 for review (Task 04 ①⑤), reversible:
  - Inter is loaded from Google Fonts (`fonts.googleapis.com`), so browsers make a request to Google. Without network access the app falls back to system fonts, and Japanese text always uses the system Japanese fonts. Self-hosting the font is an option if the team prefers no third-party request.
  - Copy changes: the all-caps `app.subtitle` ("UNIVERSITY PROJECT / MVP PHASE 2") became "大学プロジェクト · MVP Phase 2" (ja) / "Dự án đại học · MVP Phase 2" (vi). The all-caps `auth.heroEyebrow` became a sentence-case line in each language (ja: "学生と企業をつなぐインターンシップポータル"). The login page adds three feature lines and a decorative product preview built from sample values (score 92, interview status); the preview is `aria-hidden` and is not user data.

## Session summaries

Add one entry per meaningful work session. Update before ending or handing off the session. Do not create placeholder sessions as if work happened.

<!--
### YYYY-MM-DD — [Session title]
- Task IDs worked on:
- Implementation and decisions:
- Changed files:
- Tests/verification: [Commands, exact outcomes, failures and untested paths]
- Issues: [IDs; or no significant issue observed in this session]
- Status by task: [Implemented / Verified / In progress / Blocked / Not verified, with remaining requirements]
- Remaining work / decisions needed:
- Suggested spreadsheet notes: [Factual summary for columns N, O, P; no invented percentages]
-->

### 2026-12-12 — Phase 2 audit against MVP_SPEC, corrective fixes, UI polish
- **Starting point:** On `main` (`2ae3646`, same as `origin/main`), the working tree already contained the Phase 2 implementation as uncommitted and untracked changes. This included `src/features/`, `src/lib/*Backend*`, the student and company pages, `supabase/` and the Phase 2 tests. These changes were made before this session. This session audited and modified them.
- **Task IDs worked on:** 02, 03, 04, 05, 06, 07, 11, 12, 13, 14, 15, 16 and 17 (docs only). All 17 tasks were audited against `docs/MVP_SPEC.md`.
- **Implementation and decisions:**
  - Fixes for ISSUE-001 to ISSUE-009.
  - A new corrective migration `20261212000200` (party checks, local deadline date) with new RLS assertions.
  - App shell polish:
    - grouped sidebar navigation with an SVG icon set;
    - a mobile off-canvas drawer with backdrop, Escape to close and scroll lock;
    - an account card and nav badges;
    - auto-dismissing, closable toasts;
    - a page fade-in and a scroll-to-top on route change;
    - tables that become stacked cards on phones (≤640px);
    - a 2-column summary grid on small screens;
    - a reduced-motion fallback.
  - Onboarding guide with a progress bar. Student and company dashboards reorganized around "next actions".
  - Sandbox student `linh` with no experience.
  - Every new string exists in both `ja` and `vi`.
  - User-authored content is not translated.
- **Changed files (this session):**
  - `src/components/`: `Icon.tsx` (new), `Layout.tsx`, `OnboardingGuide.tsx`.
  - `src/styles.css`.
  - `src/state/AppContext.tsx`.
  - `src/lib/`: `i18n.ts`, `localSandbox.ts`.
  - `src/pages/`: `Home.tsx`, `Projects.tsx`, `Applications.tsx`, `Notifications.tsx`, `Messages.tsx`, `Companies.tsx`.
  - `src/pages/company/`: `CompanyDashboard.tsx`, `CompanyProfile.tsx`, `CompanyInternships.tsx`, `CompanyCandidates.tsx`, `CompanyApplications.tsx`, `CompanyScouts.tsx`, `CompanyTasksAndEvals.tsx`.
  - `supabase/`: `migrations/20261212000200_phase2_party_checks_local_date.sql` (new), `tests/rls_security.sql`.
  - `tests/browser/phase2-flows.spec.ts`.
  - `docs/`: `DEPLOYMENT_AND_USER_GUIDE.md`, `DEVELOPMENT_LOG.md`.
  - Not touched: `src/generated/`, `migration/original.html`, `scripts/extract-legacy.mjs`, the workbook.
- **Tests/verification** (final code, run sequentially):
  - `npm run build`: extract, `tsc -b` and `vite build` succeeded. One Vite warning: the main JS chunk is about 597 kB, over the 500 kB advisory.
  - `npx vitest run` (from `D:\GitHub\its2`): 6 files, 98/98 tests passed.
  - `npm run test:legacy`: 6/6 passed.
  - `npx playwright test`: 4/4 passed (2 specs × desktop Chrome and Pixel 7).
  - `supabase/tests/rls_security.sql` on local `postgres:16-alpine` with a Supabase shim, after the shim, the four migrations and `seed.sql`: `ALL RLS SECURITY ASSERTIONS PASSED`. The negative control without 0200 fails as expected (ISSUE-004).
  - Screenshots (desktop 1366px and Pixel 7, `vi`) of the student home, company dashboard, candidates, scouts, listings and the mobile drawer showed no page errors and no horizontal overflow.
  - Not verified: a real Supabase project or GoTrue, Supabase-mode polling (ISSUE-002), multiple real devices, and evaluation with real users.
- **Issues:** ISSUE-001 to ISSUE-011 (ISSUE-010 and ISSUE-011 are open). Decisions DEC-001 to DEC-005 await confirmation.
- **Status by task:**

  | Task | Status |
  |---|---|
  | 01 | Complete per handoff. Not re-audited beyond the build. |
  | 02 | Implemented and verified locally: migrations, constraints, duplicate-application block, demo sample including a student without experience. Supabase sample accounts not created. |
  | 03 | Implemented; RLS verified locally with the shim. Real Supabase Auth not verified. |
  | 04 | Implemented. Verified in demo mode on desktop and mobile in both locales (E2E, screenshots, i18n key scan by the review). |
  | 05, 06, 08, 09, 10, 15 | Implemented. Verified in demo mode by review and automated tests. |
  | 07, 11, 12, 13, 14 | Implemented with this session's fixes. Verified in demo mode. Supabase-mode sync not verified. |
  | 16 | In progress. Automated cross-role demo tests pass; multi-device runs, the real database and the UX evaluation are still open. |
  | 17 | Blocked (ISSUE-011). The installation and user guide is updated. |

- **Remaining work and decisions needed:**
  - ISSUE-011 deployment steps.
  - Two-browser check of Supabase mode.
  - Answers to DEC-001 to DEC-005.
  - Optional: code-split the main bundle to clear the size warning.
- **Suggested spreadsheet notes:**
  - N: Tasks 02–15 implemented and tested in demo mode. RLS verified on local PostgreSQL. Task 16 partial. Task 17 waiting for Supabase and Vercel setup.
  - O: ISSUE-001 to ISSUE-009 fixed (deploy guide, stale data, candidate search, trigger leak, UTC deadline, scout form, company profile, sample data, minor UX). ISSUE-010 and ISSUE-011 open.
  - P: DEC-001 to DEC-005 need the team's confirmation.
- **Git:** committed as `fc5005d` on `feat/phase2-mvp-audit-ui-polish`, then fast-forward merged into `main` and pushed to `origin` (`minhaye/its2`) at the project owner's explicit request.

### 2026-12-12 — Journey E2E, bundle split, schema/type consistency check
- **Task IDs worked on:** 16, 17, plus 02 and 03 (verification only).
- **Implementation and decisions:**
  - New `tests/browser/journeys.spec.ts` (Task 16 ①②, Task 17 ③). A brand-new student registers, completes the profile and a project with skill evidence, searches, opens the matching analysis and applies. Company `sakura` sees the application with its attached project and sets an interview time and place. It then finds the student in candidate search for its other listing and sends a scout. The student sees the interview details and the scout, accepts it and sends a message. The company sees the accepted scout and the message. The test runs on desktop and mobile; on mobile it uses the drawer to log out.
  - `vite.config.ts`: `manualChunks` became a function that puts React, React Router and Supabase into vendor chunks. The object form left the React chunk empty, because React is CommonJS. The app chunk went from 597.29 kB to 385.59 kB, and the >500 kB build warning is gone.
  - README: notes on the journey test and the Windows drive-letter tip (ISSUE-010).
  - Schema and type consistency check: see ISSUE-011 history.
- **Changed files:** `tests/browser/journeys.spec.ts` (new), `vite.config.ts`, `README.md`, `docs/DEVELOPMENT_LOG.md`.
- **Tests/verification** (final code, run sequentially):
  - `npm run build`: passed, no chunk-size warning. Chunks: index 385.59 kB, react 221.70 kB, supabase 228.59 kB, router 39.13 kB.
  - `npx vitest run` (from `D:\GitHub\its2`): 98/98 passed.
  - `npm run test:legacy`: 6/6 passed.
  - `npx playwright test`: 6/6 passed (3 specs × desktop and mobile).
  - Local PostgreSQL: `ALL RLS SECURITY ASSERTIONS PASSED`; the types/schema comparison found no mismatch.
- **Issues:** no new significant issue. ISSUE-011 history updated; ISSUE-010 and ISSUE-011 remain open.
- **Status by task:**
  - 16: the journey tests now cover ①② end to end in demo mode. ③ (multiple real devices on a real database) and ⑤ (evaluation with real users) are still open.
  - 17: still blocked on the owner's Supabase and Vercel accounts (ISSUE-011).
- **Remaining work and decisions needed:** the ISSUE-011 steps, and DEC-001 to DEC-005.

### 2026-12-12 — UI design refresh (theme layer)
- **Task IDs worked on:** 04 (①⑤), with screen checks on pages of 05, 06, 07, 08 and 11.
- **Implementation and decisions:**
  - New `src/theme.css`, imported after `styles.css`. It restyles the shared app without changing markup or behaviour.
    - Design tokens: Inter type, one deep teal accent, neutral greys, status colours, radii, shadows and a focus ring.
    - Translucent header with a segmented language switch; lighter sidebar with sentence-case group labels and red count badges.
    - Rounded cards, KPI tiles with icons, pill tags and status pills with a dot.
    - Next actions as rows with a chevron; calmer tables, forms, info and empty states, toasts and chat bubbles.
    - Responsive rules at 1100, 850, 640 and 550px; no hover lift on touch screens.
  - Login: deep gradient hero with three feature lines and a decorative preview card (match score, skill bars, interview status) that reuses the real `ScoreRing` and `Status` components.
  - Icons added to the student and company dashboard tiles; four new icons (`bookmark`, `chevron`, `calendar`, `shield`).
  - New and changed strings exist in `ja` and `vi`; no user-authored content is translated. Decisions for review are listed under "Design refresh made on 2026-12-12".
  - Fixed ISSUE-012 during the session.
- **Changed files:** `src/theme.css` (new), `src/main.tsx`, `index.html`, `src/components/Icon.tsx`, `src/lib/i18n.ts`, `src/pages/Login.tsx`, `src/pages/Home.tsx`, `src/pages/company/CompanyDashboard.tsx`, `docs/DEVELOPMENT_LOG.md`. Not touched: `src/generated/`, `migration/original.html`, `scripts/extract-legacy.mjs`, tests, the workbook.
- **Tests/verification** (final code, run sequentially):
  - `npm run build`: the first attempt aborted with exit code 134 (ISSUE-013); the re-run passed. Chunks: index 388.43 kB, react 221.70 kB, supabase 228.59 kB, router 39.13 kB, CSS 52.02 kB; no size warning.
  - `npx vitest run` (from `D:\GitHub\its2`): 6 files, 98/98 passed.
  - `npm run test:legacy`: 6/6 passed.
  - `npx playwright test`: first full run 5 passed, 1 failed (`[mobile] student.spec.ts`, `net::ERR_INSUFFICIENT_RESOURCES` on `page.goto`, ISSUE-013). That test alone then passed, and the full suite with `--workers=1` passed 6/6.
  - Screenshots (desktop 1440px and Pixel 7, `vi`): login, student home, internship search, listing detail, profile, company dashboard and candidate search; after the ISSUE-012 fix, student home on desktop and mobile and the mobile login. No page errors and no horizontal overflow.
  - Not verified: the `ja` locale by screenshot in this session (covered by the i18n keys and tests only), browsers other than Chromium, and opinions of real users on the new look.
- **Issues:** ISSUE-012 (found and resolved), ISSUE-013 (open, environment).
- **Status by task:** 04: visual refresh implemented and checked in demo mode on desktop and mobile. User evaluation (Task 16 ⑤) still open. Other tasks unchanged.
- **Remaining work and decisions needed:** the ISSUE-011 steps; DEC-001 to DEC-005; confirm the Google Fonts choice.
- **Suggested spreadsheet notes:**
  - N: Task 04 UI refreshed (theme layer, login hero, dashboard tiles), tested on desktop and mobile in demo mode.
  - O: ISSUE-012 mobile layout regression from the new CSS layer, fixed the same day. ISSUE-013 local memory shortage caused one build crash and one aborted browser test; re-runs passed.
  - P: Inter font loads from Google Fonts; can be self-hosted if preferred.
