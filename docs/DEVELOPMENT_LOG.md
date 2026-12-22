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
- Related task IDs: 01, 16, 17
- Date discovered: 2026-12-12
- Problem: Production deployment and the full hosted two-role acceptance flow remain unverified. As of 2026-12-18, the local frontend connects to the owner's real Supabase project, the current 21-table schema is installed, and the repository's sample data and eight synthetic Auth accounts are available. This does not verify a production deployment of this checkout.
- Cause: Earlier checks used the browser-local sandbox. The supplied Supabase project initially had the previous application's incompatible schema; it has now been replaced in the active schema while retaining a locked archive. Production frontend configuration/deployment still needs separate verification.
- Countermeasure: Hosted schema installation, explicit sample import and eight-account connected browser checks are done. Verify frontend deployment configuration, full desktop/mobile P0 mutation flows and cross-device behavior when deployment is requested. The complete SQL RLS suite has passed locally with an Auth shim; no hosted execution of that entire assertion script is claimed.
- Responsible person/role: project owner / implementer (not formally assigned)
- Target date: not agreed. The spec asks for the URL to be ready before the 16/12 class (Task 17 ⑤).
- Status: Open for production deployment and full acceptance; local connection/schema/data setup implemented
- Resolution date: not yet resolved
- Verification and results: Hosted PostgreSQL confirms 21 RLS-enabled active tables, 26 canonical skills, eight Auth users, five student profiles, three companies and five internships. Connected browser verification is recorded in the latest session below; production deployment remains unverified.
- History / follow-up:
  - 2026-12-12 (second session): partial substitute verification, still without real Supabase.
    - The four migrations were applied to local PostgreSQL 16 with the shim.
    - All 21 tables in `src/lib/database.types.ts` (Row, Insert, Update) were compared with `information_schema`: no mismatch. The comparator was checked with a negative control (a renamed column and a changed nullability were both reported).
    - The 6 RPC signatures, the status/enum values against the `CHECK` constraints, and the 26 seeded skill IDs against `src/features/skills/catalog.ts` all match.
    - `rls_security.sql` passed again.
    - A full local Supabase stack (Auth, PostgREST) was not started: downloading the Supabase CLI was blocked by the agent's tool permissions. The owner can allow it, or deploy as planned.
  - 2026-12-12 (repository sync and status check): no production URL was found in the repository. GitHub's deployment and commit-status endpoints returned HTTP 404 for the available GitHub CLI account; this does not establish whether a Vercel deployment exists. Production Supabase verification remains open.
  - 2026-12-12 (live deployment check): the owner supplied `https://its2-omega.vercel.app/`. The frontend is live in Local Sandbox mode. Production Supabase configuration and verification remain open.
  - 2026-12-18 (local connection check): the fresh checkout served `/login` at `http://127.0.0.1:5173` with HTTP 200, but the runtime reported `isSupabaseConfigured=false` and backend mode `demo`. The browser displayed the local-demo badge with zero page errors or failed requests. Current code requires a nonempty `VITE_SUPABASE_URL` with an HTTP(S) prefix and a nonempty `VITE_SUPABASE_PUBLISHABLE_KEY`; at least one runtime requirement is not met. Environment file values were not inspected or changed. Auth/Data API probes were skipped because no configured client exists; this does not establish the health or existence of a remote database. Correct public frontend configuration is needed before repeating the connected check. Sanitized evidence: ignored `test-results/local-connection-check.json`.
  - 2026-12-18 (Supabase connection requested): added the previously supplied public URL and publishable key for the same project to ignored `.env.local`, without reading existing values. The browser now uses backend mode `supabase`, Auth settings returned HTTP 200, and PostgreSQL connected successfully with trusted TLS in a READ ONLY transaction. Catalog inspection confirms nine legacy `itss_*` tables and none of the 21 tables this checkout requires; five sampled new table names returned `PGRST205` / 404. The prepared five-migration transaction and all repository RLS assertions passed on isolated PGlite with an Auth shim (ISSUE-025), including preservation checks. Remote schema installation awaits explicit approval for this different 21-table scope; the earlier nine-table schema approval was for the previous checkout. No remote schema or user data was changed.
  - 2026-12-18 (authorized schema replacement and sample import): installed the current schema and statically seeded its fixtures with eight synthetic Auth identities. Real Chromium login passed 8/8 accounts against hosted Auth, followed by raw Data API counts, source-specific portfolio/application/Scout/conversation/message/task/evaluation reads, denial of another account's owner-only `profiles` row, role-route redirects and current-session sign-out. Twenty-four feature-route renders passed with zero page errors or Supabase HTTP errors. Screenshots of the student conversation and company task page were reviewed. This verifies the local connected frontend; production deployment, full mutation journeys and physical cross-device/mobile checks remain outside this completed setup.
  - 2026-12-22 (read-only live check):
    - `https://its2-omega.vercel.app/login` returned HTTP 200 and rendered the login form in Supabase mode. There were zero page errors and no non-GET requests. The configuration error recorded on 2026-12-21 is no longer shown.
    - The deployed app chunk (`index-DL4Fo867.js`) differs from a local build of `fb5908c` (`index-CM-2TjRc.js`). The CSS, react, router and supabase chunks match.
    - A different hash can come from a different commit or from different build-time public values, so the deployed commit is not confirmed.
    - No live login or write was performed.
    - The stock Playwright suite registers accounts (e.g. `tests/browser/journeys.spec.ts:12`). It was therefore run only against an isolated sandbox build, not against hosted Supabase.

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
- History / follow-up:
  - 2026-12-22 (recurrence during the interview 2 Phase 2 verification): another desktop program (PDFTranslate) held about 29 GB of committed memory. Free virtual memory fell to between 0.1 and 1 GB. The agent did not stop that program. Effects:
    - A default parallel Vitest run lost one worker ("Worker exited unexpectedly"; the re-run aborted with exit code 134). With `--maxWorkers=2` the suite passed 202/202.
    - Chromium failed tall full-page screenshots ("Unable to capture screenshot"). The stock E2E `[mobile] student.spec.ts` therefore failed at its final full-page capture of the student home; every earlier step passed. A diagnostic run of the same spec with device scale factor 1 passed.
    - A later audit run ended with "Zone Allocation failed - process out of memory".
  - No assertion failed because of app behaviour. Status stays Open.
  - 2026-12-22 (later): the user closed PDFTranslate, and free virtual memory rose to about 39 GB. Every check that had been skipped was re-run on the final code and passed: Vitest 202/202, `npm run build`, the stock E2E suite 10/10 (including `[mobile] student.spec.ts` with its full-page screenshot), and the full desktop and Pixel 7 audit. No screenshot fallback was needed. Status stays Open, because it depends on the machine.

### ISSUE-014 — Spec fields and ERD missing (company address, project technologies)
- Related task IDs: 02, 06, 07
- Date discovered: 2026-12-13
- Problem: The 2026-12-13 audit against `docs/MVP_SPEC.md` found three missing items:
  - Task 07 ① lists "địa chỉ" (address) for the company profile. There was only a city-level `location` (5 values, one of them `remote`).
  - Task 06 ② lists "công nghệ sử dụng" (technologies used). A project could only link skills from the 26-entry catalog; other technologies fit only in the free-text description.
  - Task 02 ① asks for an ERD. The repo had none.
- Cause: Confirmed. These were not implemented in earlier sessions.
- Countermeasure (actual):
  - New migration `20261213000100_phase2_spec_fields.sql`: `companies.address` and `projects.technologies`, both `text not null default ''` with a 300-character check. Both are mapped in both backends, `database.types.ts` and `domainRules.ts`.
  - The new fields are on the company profile form, the company list and detail, the listing's company panel, the project form and the portfolio, with `ja`/`vi` labels.
  - `technologies` is descriptive only. Skill evidence and matching still use the shared skill catalog (`project_skills`).
  - New `docs/ERD.md` (Mermaid, 21 tables plus `auth.users`), linked from the deployment guide.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved (demo mode and local SQL). Not verified on a real Supabase project (ISSUE-011).
- Resolution date: 2026-12-13
- Verification and results:
  - The RLS suite has new assertions: a company sets its own address; a 301-character address or technologies value fails with `23514`; company B updating company A's address changes 0 rows. The suite passed on PGlite.
  - `supabaseBackend.test.ts` checks the address and technologies payloads. Removing `address` from the payload made that test fail (mutation check).
- History / follow-up: Stored as one free-text string, not `text[]`. This is a simple, reversible MVP choice.

### ISSUE-015 — Interview and presentation times shifted by the UTC offset on every re-save
- Related task IDs: 07, 12
- Date discovered: 2026-12-13
- Problem: The company edit forms loaded the stored UTC timestamp into `datetime-local` inputs as if it were local time. Saving the form again, even for a status-only or feedback-only change, moved the interview time (Task 12 ⑤) or the presentation time (Task 07) by the browser's offset (−7 h at UTC+07). In demo mode this also happened to seed data. `presentationDate` was saved without a time-zone offset.
- Cause: Confirmed. `CompanyApplications.tsx` and `CompanyInternships.tsx` did not use the conversion helpers in `formUtils.ts`; that module was unused.
- Countermeasure (actual):
  - Both forms use `isoToLocalInput` for the initial value and `localInputToIso` when saving.
  - `formUtils.ts` moved to `src/lib/` (it is now shared).
  - The matching engine's presentation-date availability check uses `localDatePart` (local calendar date) for timestamps.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-13
- Verification and results:
  - `formUtils.test.ts` round-trips a local datetime through ISO and back.
  - A matching test uses 00:30 local on 1 Feb 2027, whose UTC date is 31 Jan. With the old `slice(0, 10)` put back, the test fails (mutation check).
  - The journey E2E (interview time entered by the company, shown to the student) passed on desktop and mobile.
- History / follow-up: When the tests run in UTC the boundary case cannot occur, so that one check is skipped there.

### ISSUE-016 — Scout selection reason not enforced; scout offered for private students
- Related task IDs: 11, 13
- Date discovered: 2026-12-13
- Problem:
  - Task 13 ② requires a selection reason. Only the form checked it. A direct Data API insert, or the sandbox backend, accepted an empty reason, and the student then saw no reason.
  - The candidate card and the portfolio page showed the scout button for a student with a private portfolio who was visible only because they had applied. The server rejected the scout, so this was a UI problem, not an authorization hole.
- Cause: Confirmed. No server-side check existed, and the buttons did not check portfolio visibility.
- Countermeasure (actual):
  - Migration `20261213000100` adds `require_scout_selection_reason()` as an AFTER INSERT trigger. It runs after the BEFORE validation triggers, RLS and constraints, so unauthorized callers still get the permission error. A check constraint would also have blocked accepting or declining older scouts.
  - The sandbox runs the same check in the same order (after the authorization rules). `supabaseBackend.sendScout` fails fast before calling the API.
  - `isScoutableVisibility` hides the scout action for private students: candidate card, portfolio, scout form student list. An explanation is shown instead.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved (demo mode and local SQL); not verified on real Supabase (ISSUE-011).
- Resolution date: 2026-12-13
- Verification and results:
  - RLS suite: empty and blank reasons are rejected with `validation: scout selection reason%`. Run on PGlite:
    - Without `20261213000100`, the suite fails at that assertion.
    - Without `20261212000200`, it still fails at the ISSUE-004 non-member probe. This shows the new trigger does not mask the permission error.
    - With all migrations, it passes.
  - The sandbox and Supabase backend unit tests cover the empty-reason case.
  - An existing sandbox test (Task 07 ⑥ deadline day) sent a scout with an empty reason as setup. It now sends a reason, so it still tests only the deadline. The expired-listing case still sends an empty reason and still gets `deadline_passed`, which shows the deadline check runs first.
- History / follow-up: none.

### ISSUE-017 — Recommendation order contradicted Task 15 ③
- Related task IDs: 15
- Date discovered: 2026-12-13
- Problem: Task 15 ③: "ưu tiên vị trí đáp ứng điều kiện thực tập, sau đó sắp xếp theo điểm Matching giảm dần". The listing and company sorts checked "has a score" before "conditions satisfied". A condition-satisfying listing without skill requirements (no score) therefore ranked below a scored listing with unmet conditions. The unit test asserted that order.
- Cause: Confirmed. The sort keys were in the wrong order in `recommendations/engine.ts` and in the unused `compareRecommendedMatches` in `matching/engine.ts`.
- Countermeasure (actual):
  - Sort by conditions satisfied first, then by score descending, with no-score listings last within each condition group.
  - The test expectations were changed to the order the spec requires; no assertion was removed.
  - Review follow-up: the company card's score and skill advice now come from the company's best-ranked listing that has a score. A top listing without skill requirements no longer hides them. The ranking itself is unchanged.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-13
- Verification and results: Recommendation and matching engine tests pass with the corrected order, plus a new test for the company card case. Full Vitest 129/129.
- History / follow-up: none.

### ISSUE-018 — Matching texts contradicted the evidence rule or addressed the wrong role
- Related task IDs: 06, 09, 10, 11
- Date discovered: 2026-12-13
- Problem:
  - Several texts told students that linking an achievement proves a skill, which contradicts Task 06 ④ (only projects with contribution and outcome count): `matching.action.add_project_evidence`, `portfolio.evidencePrompt`, the achievement form's skill label, and the `ja` `portfolio.addEvidenceFor`.
  - `matching.disclaimer` said the score includes internship conditions. It does not; conditions are shown separately (Task 09 ⑤).
  - Companies saw student-addressed instructions ("add skills to your profile") in candidate cards and the portfolio match panel. For a listing without skill requirements, the candidate page wrongly said the students had no skills.
  - "Conditions match" was shown when the student had entered no conditions at all.
- Cause: Confirmed. These were wording and audience gaps; the score formula itself was correct.
- Countermeasure (actual):
  - Texts corrected in `ja` and `vi`; the achievement form has its own label key.
  - `MatchBreakdown`/`ReasonList` take an `audience` prop and use company wording for company viewers.
  - When a listing has no skill requirements, company viewers get a link to add requirements.
  - A new reason, `conditions_not_set`, is shown when the student has no condition preferences. Review follow-up: it is also used in the no-skill-data case and in the "unmet conditions" box.
  - The score formula is unchanged.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-13
- Verification and results: Matching engine tests for `conditions_not_set`/`conditions_aligned`, with and without skill data. Full Vitest and E2E passed.
- History / follow-up: Task 09 ⑤ "Đã từng đi thực tập" is still approximated (DEC-006).

### ISSUE-019 — Failed first load shown as empty lists; unsaved profile edits lost
- Related task IDs: 04, 05
- Date discovered: 2026-12-13
- Problem:
  - Task 04 ⑦: when the first data load failed, about 12 pages showed their empty state ("no applications yet") next to the error banner. A failed load looked like having no data.
  - The student profile form had no draft persistence. Leaving the page, reloading or a demo-mode reload discarded unsaved edits. The `useFormDraft` hook existed but nothing used it.
- Cause: Confirmed. Layout always rendered the page, and the context did not track whether data had loaded for the current user.
- Countermeasure (actual):
  - `AppContext` exposes `dataReady`: data loaded for the current user.
  - When the first load fails, `Layout` shows the error with a Retry button instead of the page. A failed background refresh shows a banner that says older data is being shown.
  - The profile form uses `useFormDraft` (sessionStorage, per user) with a "restored draft" notice and a discard button.
  - Review follow-up:
    - A draft stores only the edited fields and the saved value each edit started from. On restore, untouched fields keep the current saved values, and an edit is dropped if that field was saved elsewhere since.
    - Drafts are cleared whenever the signed-in account changes: logout, sign-out in another tab, or an expired session.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-13
- Verification and results:
  - New `App.test.tsx` case: login while the listing load fails shows "Không thể tải dữ liệu." with Retry and no empty-state text; Retry then loads the page. With the Layout change reverted, the test fails (mutation check).
  - Another `App.test.tsx` case: an unsaved profile edit is restored after remount, then removed when another tab signs out. With the clearing removed, the test fails (mutation check).
  - `formUtils.test.ts` covers restore, commit, discard, edited-fields-only storage, stale edits and `clearAllFormDrafts`.
- History / follow-up: Drafts are kept for the browser tab session only (sessionStorage).

### ISSUE-020 — Profile form could open empty right after login and stay empty
- Related task IDs: 03, 04, 05
- Date discovered: 2026-12-13
- Problem: After logging in from the login page, the app committed the user first and loaded the student's data afterwards. During that gap, `/profile` rendered the form from an empty profile. The form keeps its first values, so it stayed empty after the data arrived. Saving it would overwrite the saved profile with blanks. With the Supabase backend, network latency makes this gap visible; in demo mode the data arrives in the same tick, so it did not show.
- Cause: Confirmed. `enterSession` commits the user before `loadDomainData` resolves, and Layout rendered the page without checking that the data belonged to the signed-in account. The behaviour predates this session; review round 2 found it.
- Countermeasure (actual): Layout shows the loading state until `dataReady` (data loaded for the current account), or the error with Retry if the load fails. Pages therefore never render with another account's data or with no data.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved (demo mode with simulated latency); not verified against real Supabase (ISSUE-011).
- Resolution date: 2026-12-13
- Verification and results: New `App.test.tsx` case. It delays `getStudentBundle` by 50 ms, logs in with `/profile` as the target, and checks that the major field shows the saved value. Before the fix the field was empty (test failed); after the fix it passes.
- History / follow-up: none.

### ISSUE-021 — Interview scheduling accepted incomplete and past dates
- Related task IDs: 04, 12, 14, 15, 16, 17
- Date discovered: 2026-12-14
- Problem / cause: The status form and sandbox mutation accepted an empty or unvalidated interview timestamp, and `localInputToIso` could roll over impossible calendar dates (e.g., Feb 30). Student Home and Company Dashboard checked only status/timestamp presence or raw `Date.parse`, allowing past interviews to appear as upcoming. The upstream wall-clock conversion fix (ISSUE-015) is present and addresses a different problem.
- Countermeasure: Actual. Added `src/features/applications/interview.ts` (`interviewInstant`, `interviewDateError`, `isUpcomingInterview`, `applicationGuidanceKey`), updated `localInputToIso` in `src/lib/formUtils.ts` to reject rolled-over calendar dates, enforced `interviewDateError` in both `CompanyApplications.tsx` (`noValidate` + inline `FieldError` + focus) and `LocalSandboxBackend.updateApplicationStatus`, preserved unchanged historical past timestamps on unrelated edits, and filtered upcoming actions on `Home.tsx` and `CompanyDashboard.tsx` using `interviewInstant(interviewAt) > now`.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-14
- Verification and results: `src/features/applications/interview.test.ts` (5/5), `src/lib/formUtils.test.ts` (11/11), `src/lib/localSandbox.test.ts` (27/27), `src/App.test.tsx` (31/31), and Playwright `tests/browser/demo-journey.spec.ts` (desktop & mobile in `Asia/Ho_Chi_Minh`, including double-save round-trip on `2027-01-15T14:00`) all passed.
- History / follow-up: none.

### ISSUE-022 — Application guidance and validation feedback could mislead
- Related task IDs: 04, 10, 12, 15, 16
- Date discovered: 2026-12-14
- Problem / cause: Match advice and application links (`Home.tsx`, `Matching.tsx`, `MatchBreakdown.tsx`, `Internships.tsx`) could suggest applying again to an already-applied listing. Progress views had no status-derived guidance separate from company-authored notes. `Layout.tsx` inferred error toast severity from key prefixes or Japanese text, causing validation notices in `Profile.tsx`, `Projects.tsx`, `CompanyProfile.tsx`, and `CompanyInternships.tsx` to show a success check icon. Forms without `noValidate` could trigger browser-locale native validation prompts instead of app-localized feedback.
- Countermeasure: Actual. Filtered apply-only actions and switched CTAs to `applications.viewProgress` (`/applications?id=...`) when an application exists; separated `applications.nextStep` (status-derived `applicationGuidanceKey`) from `applications.companyNote` in `Applications.tsx`, `Home.tsx`, and `CompanyApplications.tsx`; added explicit `noticeIsError` (`tone?: 'error'`) in `AppContext.tsx` and `Layout.tsx` (`role="alert"`, error icon); added `noValidate` + localized accessible validation (`FieldError`, `aria-invalid`, `aria-describedby`) on `Internships.tsx`, `CompanyApplications.tsx`, `Login.tsx`, `Profile.tsx`, and `Projects.tsx`; fixed `logout` in `AppContext.tsx` to clear notices without `isError: true`.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-14
- Verification and results: `src/App.test.tsx` verified error toast `role="alert"` + `toast-error` class and localized `ja`/`vi` validation errors; Playwright `demo-journey.spec.ts` verified Japanese validation under an `en-US` browser locale.
- History / follow-up: none.

### ISSUE-023 — Match labels conflated open applications with fit; achievement tags were omitted from candidate search
- Related task IDs: 04, 06, 08, 09, 10, 11, 15, 16
- Date discovered: 2026-12-14
- Problem / cause: `EligibilityBadge` displayed `応募可能` even when condition warnings were present; recommendation ordering (conditions first, score second) had no direct explanation; `CompanyCandidates.tsx` omitted achievement skill tags/titles and English skill aliases from candidate search; skill evidence wording across `Profile.tsx`, `Portfolio.tsx`, and `MatchBreakdown.tsx` needed clearer distinction between project-evidenced (1 pt) and declared/achievement-only (0.5 pt).
- Countermeasure: Actual. Replaced `EligibilityBadge` with `MatchFitBadges` (separating `applications.open`/`closed` from `matching.fit.aligned`/`warning`/`unchecked`), added `applications.openExplanation` and `matching.recommendationOrder` in `ja`/`vi`, added evidence-rule hints on `Profile.tsx` and `Portfolio.tsx`, and indexed `bundle.achievements` skill tags (with canonical slugs/labels/aliases) and achievement titles in `CompanyCandidates.tsx` without altering matching weights or `rankCandidates`.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-14
- Verification and results: `src/App.test.tsx` verified candidate search by achievement-only skill (`Teamwork`) while keeping it declared (0.5 pt), and verified `j5` (56%, aligned) ranking above `j1` (94%, condition warning); `demo-journey.spec.ts` verified `94% -> 100%` and recommendation reordering after updating availability and `p1`.
- History / follow-up: none.

### ISSUE-024 — Logout from `/portfolio` redirected next company login to `NotFound`; interview location lacked scheme validation
- Related task IDs: 03, 04, 12, 16
- Date discovered: 2026-12-14
- Problem / cause: Logging out from `/portfolio` (or `/portfolio?student=s1`) caused `Layout.tsx` to redirect to `/login` with `state: {from: ...}`; `Login.tsx` matched `from.startsWith('/portfolio')` and sent a newly logged-in company user to `/portfolio` (rendering `NotFound` when no `student` query was present, or staying on the student view instead of `/company`). Separately, `interviewLocation` accepted unsafe URL schemes like `javascript:` or `data:` at input/sandbox boundaries (though `Applications.tsx` only linked `isSafeHttpUrl`).
- Countermeasure: Actual. Added `loggingOutRef` in `Layout.tsx` so explicit logout clears `state.from`, and tightened `Login.tsx` `safeTarget` to require exact `/company` boundary or `/portfolio?student=...` for company redirects. Added `interviewLocationError` in `src/features/applications/interview.ts`, enforced in both `CompanyApplications.tsx` and `LocalSandboxBackend.updateApplicationStatus`, rejecting non-HTTP(S) URI schemes while allowing plain physical locations and valid `http(s)://` URLs.
- Responsible person/role: implementer (coding agent)
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-14
- Verification and results: `src/features/applications/interview.test.ts`, `src/lib/localSandbox.test.ts`, `src/App.test.tsx` (logout from `/portfolio?student=s1` -> `sakura` login lands on `/company`; `javascript:` rejected on save and never linked if pre-existing), and Playwright `demo-journey.spec.ts` (desktop & mobile) all passed.
- History / follow-up: none.

### ISSUE-025 - Migration grant reset includes existing unrelated tables
- Related task IDs: 02, 03, 16, 17
- Date discovered: 2026-12-18
- Problem: Connecting this checkout to the supplied Supabase project exposes a schema mismatch: the project has nine RLS-enabled `itss_*` tables, while this code requires 21 differently named tables. The RLS migration revokes privileges on all tables and sequences in `public`, including the existing app's tables.
- Cause: Confirmed by read-only PostgreSQL catalog inspection and `20261209000200_phase2_rls_and_grants.sql` lines 8-9. The migration assumes an otherwise empty public schema.
- Countermeasure: Implemented locally. Scoped the privilege reset to the 21 tables owned by this app and removed the reset of unrelated sequence privileges (the new schema uses UUIDs). Prepared a guarded transaction with checks for name collisions, preservation of existing table rows/ACLs, existing function ACLs, existing Auth triggers and Auth user count, plus all five migrations and installation checks.
- Responsible person/role: coding agent (implementation and local verification)
- Target date: not set
- Status: Resolved; fixed migration applied to the hosted test project
- Resolution date: 2026-12-18
- Verification and results: The original migration reproduced loss of existing table and sequence grants on isolated PostgreSQL WASM. After the fix, all five migrations, `seed.sql`, and the complete `rls_security.sql` assertion suite passed, producing 21 app tables and 26 skills while preserving every tested legacy SELECT/INSERT/UPDATE/DELETE and sequence USAGE/SELECT grant. The exact guarded SQL bundle passed the same suite; synthetic Auth fixtures rolled back to zero. The subsequent archive-preserving bundle was applied to hosted Supabase, and final connected login/read/role checks passed for all eight synthetic accounts. The full SQL assertion suite remains locally verified, rather than claimed as a hosted run.
- History / follow-up: The owner subsequently authorized the current schema and sample import. The archive-preserving replacement transaction committed successfully with the scoped privilege fix: 21 active RLS-enabled tables and 26 skills. Existing Auth UUIDs/passwords were retained; all nine legacy tables retain their audited row counts in locked `itss_legacy_archive_20261218`. Hosted browser verification is recorded separately below.

### ISSUE-026 - Static repository task lacks its required company connection
- Related task IDs: 02, 13, 16
- Date discovered: 2026-12-18
- Problem: `createSandboxSeed()` defines task `t1` for student `s3`, company `c2`, internship `j3`, but its application/scout fixtures contain no connection between that student and company. The database requires such a connection before a practical task can be inserted.
- Cause: Confirmed by the static fixture graph and `validate_task_insert()` in the hardening migration. The browser-local seed is assigned directly and does not pass through insertion validation.
- Countermeasure: The explicitly requested repository-to-staging seed adds one pending supporting Scout for that task, with a selection reason, before inserting the task. Existing application/Scout states and all database guards/RLS remain unchanged. System triggers generate notifications and the application conversation; the import checks that all three original notification targets are represented rather than duplicating them.
- Responsible person/role: coding agent (seed adaptation and verification)
- Target date: not set
- Status: Resolved; adapted seed committed to the hosted test database
- Resolution date: 2026-12-18
- Verification and results: On isolated PGlite with the current five migrations, the complete repository seed passed with eight Auth actor fixtures: five students, three companies, five internships, four projects, two achievements, one application, three Scouts (two original plus one supporting), one conversation/message/task/evaluation and seven generated notifications. All three original notification targets matched, and the full SQL RLS suite passed with Auth fixtures rolled back to the original eight.
- History / follow-up: User explicitly requested uploading data from the current repository and ignoring the previous database contents. This is an owner-invoked static fixture import into synthetic test accounts; no browser storage is read or automatically imported. Hosted import committed with the same tested row counts, including one supporting Scout and all three source notification targets matched. Triggers and RLS remain enabled.

### ISSUE-027 - Database SSL enforcement is disabled on the supplied test project
- Related task IDs: 02, 16, 17
- Date discovered: 2026-12-18
- Problem: Functional connectivity checks pass, but the pooler-to-PostgreSQL backend connection reports `pg_stat_ssl.ssl=false`. The client-to-pooler socket separately uses certificate-verified TLS 1.3. This is a database transport configuration finding, not a failure of frontend HTTPS, login or Data API reads.
- Cause: Confirmed by the read-only CLI `ssl-enforcement get --experimental`: `appliedSuccessfully=true`, `currentConfig.database=false`.
- Countermeasure: Recommend enabling database SSL enforcement in a suitable reconnect window and rechecking both connection legs. [Supabase documentation](https://supabase.com/docs/guides/platform/ssl-enforcement) states that this setting covers both shared-pooler legs and changing it closes pooled connections. No configuration was changed during this connection-test request.
- Responsible person/role: project owner / implementer (not formally assigned)
- Target date: not set
- Status: Open (configuration hardening; functional connectivity is not blocked)
- Resolution date: not resolved
- Verification and results: Trusted-CA validation succeeded on the actual client socket (`encrypted=true`, `authorized=true`, TLS 1.3). PostgreSQL backend SSL statistics independently reported false. Read-only CLI settings confirmed enforcement disabled. Auth/API checks passed 8/8 accounts and 168 table endpoint checks; two simultaneous browser contexts passed token refresh, F5 session persistence and shared record reads.
- History / follow-up: The first probe incorrectly treated backend `pg_stat_ssl` as the client-to-pooler TLS state. The corrected probe checks the actual client TLS socket and reports the backend leg separately; no disabled certificate checks or plaintext client fallback was used. Evidence: ignored `connection-health-postgres.json` and `connection-health-ssl-settings.json` under `test-results/`.

### ISSUE-028 - Demo UI tests pick up local Supabase configuration
- Related task IDs: 01, 03, 16
- Date discovered: 2026-12-18
- Problem: Running `npm test` with a configured `.env.local` selects the Supabase backend in demo-based UI tests; 31 `App.test.tsx` cases failed while 111 other cases passed.
- Cause: Confirmed by the backend selection and the demo accounts seeded by `App.test.tsx`: Vite loads the public Supabase configuration while those tests expect the local sandbox.
- Countermeasure: On 2026-12-21, made `App.test.tsx` explicitly inject its sandbox fixture through a test-only backend factory mock. The application factory now always selects Supabase. The normal `npm test` command works with Supabase configured and does not require modifying `.env.local`.
- Responsible person/role: coding agent (investigation and verification); no owner assigned for the durable fix
- Target date: not set
- Status: Resolved
- Resolution date: 2026-12-21
- Verification and results: Initial connected-environment run on 2026-12-18: 111 passed, 31 failed; temporary isolated run: 142/142 passed. On 2026-12-21, normal `npm test` with the public Supabase configuration present passed 145/145 tests across 11 files. `npm run test:legacy`: 6/6 passed. Build passed with 131 modules.
- History / follow-up: The first sandboxed test process stalled at startup and was stopped; the rerun outside the sandbox exposed the separate configuration mismatch above. No production data was intentionally changed by these tests.

### ISSUE-029 - Missing configuration silently selected local demo data
- Related task IDs: 01, 02, 03, 16, 17
- Date discovered: 2026-12-21
- Problem: The user reported that the web still displayed demo data. The previous frontend factory silently chose the browser-local sandbox whenever Supabase URL/key configuration was absent, so a deployment could appear functional with isolated data.
- Cause: Confirmed in the previous `backendFactory.ts` conditional. The exact configuration of the existing Vercel deployment was not inspected, so it is not confirmed as the cause for a particular live URL.
- Countermeasure: The application backend factory now always uses Supabase. The application entry point displays a Japanese/Vietnamese connection-configuration error before mounting the provider when configuration is missing. The sandbox is explicitly mocked only in unit/component tests. Updated deployment guidance to require the two public Vite variables and a rebuild.
- Responsible person/role: coding agent (implementation and testing)
- Target date: not set
- Status: Resolved in branch; pending owner merge and deployment configuration
- Resolution date: 2026-12-21 (branch implementation)
- Verification and results: A production Vite build with empty Supabase variables rendered the error, no login input, no sandbox initialization and no Supabase requests. A configured local frontend used the actual Supabase backend and six new test users. A focused factory test confirms missing configuration cannot select the sandbox. The old browser E2E suite is sandbox-specific and was not run against the hosted database; a connected browser/application smoke check was performed separately.
- History / follow-up: Owner explicitly requested a separate branch and no merge. Vercel deployment configuration and the state of the live site remain unverified.

### ISSUE-030 - Vietnamese names in six synthetic accounts were corrupted during creation
- Related task IDs: 02, 03, 07, 16
- Date discovered: 2026-12-21
- Problem: A sample company appeared as `C?ng ty m?u 3`; the six newly created account display names and the three company contact names also contained `?` in place of Vietnamese characters. UTF-8 source text, Japanese content and the frontend font stack otherwise rendered normally.
- Cause: The sample-account creation command was piped from PowerShell to Node with non-ASCII literals. The characters were replaced with question marks before they were saved in Supabase. This is data corruption, not a font-rendering problem. The loss occurred during the previous session's setup by the coding agent.
- Countermeasure: Corrected only the known damaged values for the six explicitly created test identities: six application profile names, three company names, three contact names and corresponding Auth user metadata. Used Unicode escapes and a verified Vietnamese/Japanese round-trip, checked exact old values and account ownership before updates, and preserved other metadata and data. Added a component regression test for Vietnamese company names and mixed Vietnamese/Japanese content across search, details and language switching.
- Responsible person/role: coding agent
- Target date: not set
- Status: Resolved for the observed test data
- Resolution date: 2026-12-21
- Verification and results: All six known accounts and their Auth metadata passed a read-only recheck. Across 85 text columns in the public app schema, the only remaining question marks found by a heuristic were six valid notification URL query separators; no replacement characters were found by that scan. The exact company detail was visually reviewed on desktop and mobile. Four Chromium contexts covered 36 role/device route visits without alerts, viewport overflow, replacement characters or Supabase HTTP errors. `npm test`: 146/146 passed. `npm run build`: passed, 131 modules.
- History / follow-up: The scan is a heuristic, not proof that all possible textual content is valid. The old sandbox-only Playwright suite and deployed Vercel remain outside this hosted smoke check; ISSUE-027 remains open.

### ISSUE-031 - Interview 2 revision policy: portfolio and profile items not implemented (F1)
- Related task IDs: 05, 06, 09
- Date discovered: 2026-12-22
- Problem: Checked against section 2 "MVP修正方針" (F1) of the user-supplied `MVP資料_水2_イチイチ - [A]2回目のソリューションインタビューサマリ.pdf`, which the user asked to prioritise over the progress sheet.
  - ② There is no hard/soft skill grouping. Until the student searches, the profile picker shows only the first 14 unselected catalog skills (`src/pages/Profile.tsx:593`), and there is no "show all" control. The Supabase backend orders skills by slug (`src/lib/supabaseBackend.ts:602`). A new student therefore sees communication … nextjs, but not React, Python, TypeScript, SQL, Node.js or teamwork. The catalog has 26 skills, two of them `soft`. `it-fundamentals` is categorised as `testing` (`src/features/skills/catalog.ts:48`). Skill categories are not used anywhere in the UI.
  - ③ The student profile has no desired salary or allowance field: none exists in the type, the schema or the form.
  - ④ 希望職種 is still comma-separated free text (`src/pages/Profile.tsx:161`). The other conditions already use chips or selects.
  - ⑤ Projects accept URLs for GitHub, a demo, a video, a cover image and gallery images, plus a contribution text. There is no file attachment, no embedded video and no structured contribution field.
  - Implemented: ① badges that separate evidence-based skills from self-declared ones. ⑥ (CV/GitHub import) is deferred by the policy.
- Cause: Confirmed. Since `99aa2a4` (2026-12-14), source changes only cover the Supabase configuration guard, backend selection, the login badge and grants (`git diff --stat 99aa2a4 HEAD -- src supabase`: 9 files). The revision items have not been implemented.
- Countermeasure: 2026-12-22 (Phase 1, frontend only, no schema change):
  - ② Skills are grouped as ハードスキル（専門・技術・語学）and ソフトスキル, with category headings, in the profile picker, the selected-skill list and the portfolio chart. The picker shows up to 6 chips per category with a "show all" toggle; a search shows every match.
  - ④ 希望職種 is a set of 12 predefined role chips plus an optional "other roles" text field. Roles are stored as language-neutral keys; older text equal to a role label is mapped to its key. The portfolio now shows 希望職種.
  - ⑤ YouTube, Vimeo and direct MP4/WebM demo videos are embedded on the portfolio; the personal contribution is highlighted.
  - Still open, needing the Phase 2 migration: ② more skills and the `it-fundamentals` category, ③ desired salary, ⑤ file attachments.
  - 2026-12-22 (Phase 2, migration `20261222000100_interview2_revision.sql`, both backends):
    - ② 27 skills were added, 53 in total, for example Vue.js, Flutter / Dart, AWS, 報連相（報告・連絡・相談）, ビジネスマナー and 問題解決力. There are new categories `mobile` and `general`, and `it-fundamentals` moved to `general`. A unit test checks that the browser catalog equals the skills the migrations insert.
    - ③ The profile has an optional desired pay: amount, unit (時給・日給・月給) and currency (VND, JPY). The server checks it, and the portfolio shows it. It is a condition only: the Task 09 score formula is unchanged.
    - ④ Pay unit, currency and pay type are selects, as are the role chips added in Phase 1.
    - ⑤ A project takes up to five attachments, each a title and an http(s) link (DEC-009: links, no Storage). The portfolio and the project page show them.
    - ① is unchanged, and ⑥ stays deferred as the policy states.
- Responsible person/role: unassigned
- Target date: not set
- Status: Open. Phase 2 is implemented, verified in the sandbox build and on a local PostgreSQL 17 database, and deployed on 2026-12-22: the hosted migration was applied and checked, and the new frontend is live. Signed-in screens on the hosted site are not yet verified.
- Resolution date: not resolved
- Verification and results:
  - Code inspection.
  - A Chromium audit of an isolated sandbox build (desktop and Pixel 7, ja-JP, Asia/Tokyo) found:
    - no file input and no salary input on `/profile` or the project form;
    - 14 skill chips before any search;
    - no category headings.
  - The Supabase skill order is derived from the query and the seeded slugs. It was not observed in the hosted UI in this session.
- History / follow-up:
  - 2026-12-22: Phase 1 changes above. Verified with Vitest 167/167, the build, legacy 6/6, the sandbox Playwright suite 8/8 and sandbox screenshots (desktop and Pixel 7). Not verified on the hosted site.
  - 2026-12-22: Phase 2 changes above. The results are in the Phase 2 session summary; the F1 audit items passed on desktop on the final build.

### ISSUE-032 - Interview 2 revision policy: company and listing information gaps (F2)
- Related task IDs: 07, 08
- Date discovered: 2026-12-22
- Problem: Checked against F2 of the same policy:
  - ① Company profiles have no field for representative projects or products. Work content exists per listing (仕事内容 and responsibilities), not on the company profile.
  - ② The work environment is a single free-text field plus culture tags. There are no structured fields for the mentor system, the selection/interview flow or the HR contact method. The contact person and email stay hidden until an application reaches interview or accepted, or a scout is accepted (DEC-008).
  - ③ The allowance is free text (`internships.allowance_info`). It appears only on the listing detail, and only when filled in (`src/pages/Internships.tsx:530`). It appears on neither listing cards nor company cards: 0 of 5 listing cards showed it in the audit.
  - ④ There is no salary filter and no skill filter. A skill can be matched only through the keyword query (`src/features/internships/filters.ts:5-13`).
  - ⑥ The string 未公開 does not occur in `src`. Empty fields are hidden or shown as 未設定, e.g. `src/pages/Internships.tsx:511` and `:577`.
  - Implemented: ⑤ search, favorites and detail views (the E2E suite passes).
- Cause: Confirmed: not yet implemented (see the cause in ISSUE-031). Item ② partly conflicts with DEC-008.
- Countermeasure: 2026-12-22 (Phase 1, frontend only, no schema change):
  - ⑥ Empty company and listing fields show 未公開 instead of being hidden or showing 未設定.
  - ③ (partial) Listing cards show the allowance line, or 未公開.
  - Company size is chosen from standard bands (1〜10名 … 1,001名以上) and shown in the viewer's language; older free-text values stay as entered. This prevents mixed-language values such as `50–150名 / 50–150 nhân sự`.
  - Still open, needing the Phase 2 migration: ① products and work content, ② mentor system, selection flow and HR contact method, ③ structured salary, ④ salary and skill filters.
  - 2026-12-22 (Phase 2, same migration):
    - ① Company profiles have 代表的なプロジェクト・製品 and インターンの実際の業務内容. The keyword search covers both.
    - ② メンター制度, 選考・面接の流れ and 採用担当者への連絡方法 are separate fields. The selection flow holds up to 8 numbered steps and has a template. The contact method is public; the contact person and email stay gated (DEC-008, DEC-010 first option).
    - ③ A listing stores pay separately from 手当・補足: a type (未公開・無給・時給・日給・月給・期間中の総額), a minimum, an optional maximum and a currency. Pay shows on listing cards, company cards, the listing detail, the company's 募集管理 list and the home recommendation cards.
    - ④ The search has 専門スキル and 給与 filters. 給与 offers 有給のみ and 希望給与以上; the rule for the second is under "Design decisions" in the Phase 2 session summary. The filters are kept in the URL.
    - ⑥ Empty fields show 未公開.
- Responsible person/role: unassigned
- Target date: not set
- Status: Open. Phase 2 is implemented, verified in the sandbox build and on a local PostgreSQL 17 database, and deployed on 2026-12-22: the hosted migration was applied and checked, and the new frontend is live. Signed-in screens on the hosted site are not yet verified.
- Resolution date: not resolved
- Verification and results: Code and schema inspection. In the sandbox audit, no salary appeared on any listing card or company card, and no 未公開 text appeared on student pages.
- History / follow-up:
  - 2026-12-22: Phase 1 changes above, verified in the sandbox (see ISSUE-031). Status stays Open.
  - 2026-12-22: Phase 2 changes above. During verification, the home recommendation cards and the company's 募集管理 list still lacked the structured pay (ISSUE-038, fixed). The F2 audit items passed on desktop on the final build.

### ISSUE-033 - Interview 2 revision policy: application, scout and message gaps (F4)
- Related task IDs: 12, 13, 14
- Date discovered: 2026-12-22
- Problem: Checked against F4 of the same policy:
  - ② After applying, the listing panel offers only 応募進捗を確認 (`src/pages/Internships.tsx:637`). Messages can be reached from the applications page, but not directly. After a scout is accepted, メッセージを開く appears (`src/pages/Notifications.tsx:303-307`).
  - ③ The chat header shows the partner name and the listing title as plain text (`src/pages/Messages.tsx:248-251`). It links neither to the listing nor to the submitted application and portfolio.
  - ⑤ A scout reply consists only of the 承諾する / 辞退する buttons (`src/pages/Notifications.tsx:283-302`). There are no reply templates and no reply text.
  - The message composer is a single-line text input (`src/pages/Messages.tsx:287`), which is unsuitable for multi-line Japanese business messages.
  - Implemented:
    - ① application details and status;
    - ④ status, interview date/time and next-step guidance;
    - ⑥ apply, accept, decline and notifications.
- Cause: Confirmed: not yet implemented.
- Countermeasure: 2026-12-22 (Phase 1, frontend only, no schema change):
  - ② After applying, the listing panel offers メッセージを開く, which opens the conversation for that listing.
  - ③ The chat header links to the listing, the application or scout, and (for companies) the student's portfolio.
  - The composer is a multi-line text area. Ctrl/⌘+Enter sends; Enter adds a line, and IME composition is ignored.
  - ④ The interview status is refined to 面接日程調整中, 面接予定 or 面接済み. Interview times are shown in Japan time and Vietnam time.
  - Still open, needing the Phase 2 migration: ⑤ scout reply templates and reply text.
  - 2026-12-22 (Phase 2):
    - ② Applying, or accepting a scout, opens the conversation with the company directly.
    - ③ The chat header lists the projects sent with the application, each linked to the portfolio.
    - ⑤ The scout detail offers optional reply templates: two for 承諾 and two for 辞退. The reply text is stored with the scout (`scouts.response_message`, up to 1000 characters), and the company sees it in its scout list. A template does not replace typed text without confirmation. A confirmation also appears when the template contradicts the chosen answer. The draft is kept.
    - ①, ④ and ⑥ are unchanged and covered by the audit.
    - ④ (final pass): the chat header also shows 選考状況 with the status badge for the thread's application. It also shows the interview date and time once the company has set them, so both sides see the current state without leaving the conversation. The form label 選考ステータスを更新 now reads 選考状況を更新, the term used by the policy and the rest of the UI.
- Responsible person/role: unassigned
- Target date: not set
- Status: Open. Phase 2 is implemented, verified in the sandbox build and on a local PostgreSQL 17 database, and deployed on 2026-12-22: the hosted migration was applied and checked, and the new frontend is live. Signed-in screens on the hosted site are not yet verified.
- Resolution date: not resolved
- Verification and results: Code inspection. The sandbox audit found 0 links in the chat header and no template control on the scout detail. After Phase 2, the audit checks 「選考状況：応募済み」 in the student's chat header after applying. On the company side, after the interview is set, it checks 「選考状況：面接予定 面接日時：2027/01/20(水) 10:00（日本時間） ／ 08:00（ベトナム時間）」. Both pass on desktop and Pixel 7.
- History / follow-up:
  - 2026-12-22: Phase 1 changes above, verified in the sandbox (see ISSUE-031).
  - 2026-12-22: Phase 2 changes above. The F4 audit items passed on desktop and Pixel 7 on the final build. The E2E specs were updated for the automatic move to the conversation (F4 ②).

### ISSUE-034 - Interview 2 revision policy: practical task extensions missing (marked 追加・保留)
- Related task IDs: 12, 13, 14
- Date discovered: 2026-12-22
- Problem: The policy item on practical tasks is not met.
  - ① The task form has only student, listing, 課題名, 課題内容 and 参考資料 URL (`src/pages/company/CompanyTasksAndEvals.tsx:144-163`). `practical_tasks` has no deadline and no per-task evaluation criteria (`supabase/migrations/20261209000100_phase2_schema.sql:347-360`). Only a listing-level 評価基準 exists.
  - ② The student submits text or a URL only (`src/pages/Tasks.tsx:43`). File submission is not possible.
  - ③ Task status and feedback do not appear on the student's applications page.
  - The company form's student select lists every visible student (`src/pages/company/CompanyTasksAndEvals.tsx:121`). This includes students with no application or scout with that company. In the sandbox, sending to such a student fails with 「応募またはスカウトでつながっている学生にのみ実行できます。」 (related to DEC-003).
  - ④ The small-scale demand test is a process item and cannot be checked in code. ⑤ No auto-grading exists, which is consistent with the policy.
- Cause: Confirmed: not yet implemented. The policy marks this item as an addition on hold.
- Countermeasure: 2026-12-22 (Phase 1, frontend only, no schema change):
  - ③ Tasks for the same student and listing, with status and company comment, appear on the student's and the company's application cards.
  - The company task form lists only students in an active selection with the company: an application that is not withdrawn or rejected, or an accepted scout. It lists only that student's listings. The server rule is unchanged.
  - Still open, needing the Phase 2 migration: ① deadline and evaluation criteria per task, ② a deliverable link field.
  - 2026-12-22 (Phase 2):
    - ① The company sets a submission deadline, which must be in the future, and evaluation criteria per task.
    - ② The student submits an answer, a deliverable URL, or both; at least one is required. After the deadline the task is closed. The database triggers enforce the deadline, the required content and which fields each party may change.
    - ③ The application card shows the task status and deadline next to the company feedback.
    - ⑤ The evaluation form states that there is no automatic scoring. ④ is a process item outside the code.
    - DEC-003 is unchanged and still awaits a decision.
- Responsible person/role: unassigned
- Target date: not set
- Status: Open. Phase 2 is implemented, verified in the sandbox build and on a local PostgreSQL 17 database, and deployed on 2026-12-22: the hosted migration was applied and checked, and the new frontend is live. Signed-in screens on the hosted site are not yet verified.
- Resolution date: not resolved
- Verification and results: Code and schema inspection, plus the sandbox audit of `/tasks` and the company task page. The Supabase-mode error for an unconnected student was not exercised.
- History / follow-up:
  - 2026-12-22: Phase 1 changes above, verified in the sandbox (see ISSUE-031).
  - 2026-12-22: Phase 2 changes above. The task audit items passed on desktop and Pixel 7 on the final build. Section 16 of the SQL RLS suite tests the deadline and field rules on PostgreSQL 17.

### ISSUE-035 - Common UI/UX revision items and Japanese wording problems for Japanese users
- Related task IDs: 04, 08, 10, 12, 13, 14, 16
- Date discovered: 2026-12-22
- Problem:
  - **UI/UX policy:**
    - ① Cards cannot be expanded or collapsed. There is no `<details>`, no `aria-expanded` outside the mobile menu, and no text clamp. Listing cards show the full description.
    - ② Listing cards show the match score and application status, but no salary.
    - ③ Profile, projects and portfolio are still three separate pages. They link to each other, but have not been simplified.
    - ④ (icons, progress bars, score rings) and ⑤ (JA/VN switching, onboarding) are implemented.
  - **Japanese wording and presentation:**
    - Internal project labels appear in the product chrome: the header subtitle 大学プロジェクト · MVP Phase 2 (`src/lib/i18n.ts:9`) and the tab title `… | インターンシップ・マッチング MVP Phase 2` (`src/components/Layout.tsx:120`, `index.html:8`).
    - The listing detail labels the company's required skills 希望するスキル (`src/pages/Internships.tsx:503`). This reads as the student's wish; 求めるスキル is the expected term.
    - A required-field asterisk appears in a read-only label: 志望動機・自己PRメッセージ * (`src/lib/i18n.ts:397`, used at `src/pages/Applications.tsx:154`). The narrow column breaks the word as メッセー/ジ.
    - The Japanese next action suggests カジュアル相談 (`src/lib/i18n.ts:336`). This feature does not exist, and the Vietnamese text does not mention it.
    - 面談 and 面接 are mixed: the company dashboard says 面接予定 (`:776`) and the student dashboard says 面談予定 (`:858`). The status label 面談・面接調整 (`:409`) still reads as "being arranged" after a date is fixed.
    - Okurigana is inconsistent: 辞退・取下げ (`:412`) versus 応募を取り下げる.
    - The generic error message uses the developer term 状態遷移 (`:445`).
    - The hours label uses an ASCII unit: 週あたりの参加可能時間 (h) (`:205`).
    - An empty project selection is shown as 未設定 (`src/pages/Applications.tsx:177`).
    - KPI tile labels on the desktop home page break mid-word.
  - **Dates:** Times are formatted in the viewer's local time zone without a time-zone label (`src/components/ui.tsx:150`). In the audit, one stored instant showed as 23:00 in Asia/Tokyo and 21:00 in Asia/Ho_Chi_Minh.
  - **Locale data:** The Vietnamese `matching.formulaNote` contains the Japanese 「・」 (`src/lib/i18n.ts:829`).
  - **Sample data:** `sizeBand` values contain Vietnamese text that is shown in the Japanese UI, e.g. `50–150名 / 50–150 nhân sự` (`src/lib/localSandbox.ts:397`). Listing j1 has a presentation date of 2026-12-20, already past, while its application deadline is 2027-02-15 (`:460`).
  - **Minor:** On application cards the status appears three times. The 保存済み bookmark state uses the same filled style as primary buttons.
- Cause: Confirmed for the code-level items by inspection; the wording was not reviewed by a native Japanese speaker. The hosted data was seeded from the repository fixtures on 2026-12-18, but the hosted values were not re-read in this session.
- Countermeasure: 2026-12-22 (Phase 1, frontend only, no schema change):
  - UI ① Long card descriptions are clamped to three lines with 続きを読む／閉じる. Recommendation details (reasons, skills, conditions, next action) are behind a 推薦理由・スキルの詳細 toggle.
  - UI ② Listing cards show the allowance line, score, and application status beside the score.
  - UI ③ Profile, projects and portfolio share a tab bar.
  - Wording: the header subtitle is 日越インターンシップ・プラットフォーム and the tab title no longer contains "MVP Phase 2". Other fixes: 求めるスキル; no asterisk in read-only labels; カジュアル相談 removed; 面談 replaced by 面接; 応募取り下げ; the error message no longer says 状態遷移; 週あたりの参加可能時間（時間）; an empty project selection shows 選択なし. Japanese labels use full-width colons and parentheses.
  - Dates: timestamps carry the zone label (JST, UTC+7). Appointments (interviews, presentations) show Japan time and Vietnam time, with the weekday. Deadline dates state "Vietnam time, until 23:59". Date-time inputs explain which zone to type in.
  - Japanese line breaking uses `word-break: auto-phrase` for headings, KPI labels, tabs, chips and help texts.
  - Locale and sample data: the vi `matching.formulaNote` uses " / "; sandbox size bands, demo account labels and a schedule note are no longer bilingual; sandbox presentation dates are in the future. The status no longer appears three times on application cards, and the saved bookmark has its own style.
  - 2026-12-22 (Phase 2):
    - UI ② Company cards list up to three open roles. Each role shows its pay, 適合度 (from the shared matching engine) and the application status, or 未応募.
    - UI ① The main recommendation reason stays on the card. The other reasons, the skills and the next action are behind the toggle (for the toggle defect, see ISSUE-037).
    - Typography:
      - Counts in headings use full-width parentheses, such as （2）, and result counts read 5件.
      - Parenthesised notes after Japanese text use full-width parentheses.
      - Japanese lists use 「、」 and labels use 「：」.
      - The skill label is 自動テスト（E2E）, and the month counter is ヶ月 throughout.
    - Wording:
      - Delete confirmations read 「○○」を削除しますか？この操作は取り消せません。
      - The data-reset confirmation says スカウト instead of 招待.
      - The company's scout list heading is 選定理由.
      - The selection-flow template no longer lists カジュアル面談 as a selection step.
- Responsible person/role: unassigned
- Target date: not set
- Status: Open. The code changes are verified in the sandbox. The hosted site and a native Japanese wording review are not done.
- Resolution date: not resolved
- Verification and results:
  - Static i18n scan: 540 namespaced keys, all with ja and vi values. There are no missing keys and no Vietnamese UI text in the Japanese UI except the language switch.
  - Chromium sandbox audit with screenshots on desktop and Pixel 7: no horizontal overflow on any student or company page, no page errors and no console errors.
- History / follow-up:
  - 2026-12-22: Phase 1 changes above. A sandbox scan of 10 student and 6 company pages in both layouts found no raw i18n keys, no Vietnamese text in the Japanese UI and no horizontal overflow, after the bilingual sample schedule note was fixed.
  - 2026-12-22: correction. UI ① was not actually met after Phase 1, because the details toggle never hid its content (ISSUE-037). It is fixed in Phase 2.
  - 2026-12-22: Phase 2 changes above. The final-build audit scanned 21 pages and found no Vietnamese text in the Japanese UI, no raw keys and no horizontal overflow. A follow-up desktop scan of the projects, profile, home, matching, 募集管理 and scout pages found no half-width parentheses after Japanese text. A native-speaker review is still not done.

### ISSUE-036 - Search boxes dropped keystrokes and broke Japanese IME input
- Related task IDs: 08, 10
- Date discovered: 2026-12-22
- Problem: On `/internships` and `/companies`, fast typing in the keyword box lost characters, and Japanese IME composition produced broken text. A Chromium probe of the sandbox build produced the following:
  - Typing `React Python TypeScript` left only `t`.
  - Composing ウェブ produced `ううぇうぇbウェブウェブ`.
  - The same probe on the profile name input gave the exact text.
- Cause: Confirmed. The inputs were bound directly to the URL query. Each keystroke started a router navigation, and the input re-rendered from the URL before the navigation had applied the previous value.
- Countermeasure: New hook `useUrlFilterState` (`src/lib/urlState.ts`), used by both search pages:
  - The filters live in component state and are mirrored to the URL with replace navigation.
  - Back and forward navigation still restore them.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved in the sandbox build; the hosted site is not verified.
- Resolution date: 2026-12-22
- Verification and results:
  - The probe now returns `React Python TypeScript` and `ウェブ` on both pages.
  - New E2E `tests/browser/search-input.spec.ts` passed on desktop and Pixel 7. It covers fast typing, IME composition through Chrome DevTools Protocol, and filters kept after opening a detail page and going back.
- History / follow-up: none.

### ISSUE-037 - Recommendation details never collapsed (UI ①); the Phase 1 audit missed it
- Related task IDs: 04, 15, 16
- Date discovered: 2026-12-22
- Problem: On the student home, the 推薦理由・スキルの詳細 toggle showed its collapsed arrow while its content stayed visible:
  - Each recommendation card was about 700 px tall on a Pixel 7.
  - The mobile home page was 7,180 CSS px tall in Vietnamese.
  - The Phase 1 audit still reported UI ① as met, because its check only clicked an expand button and did not test whether the details were hidden.
- Cause: Confirmed. `.disclosure-body { display: grid }` in `src/theme.css` overrides the browser rule `[hidden] { display: none }`, so the `hidden` attribute had no effect. The jsdom tests do not load this stylesheet.
- Countermeasure:
  - CSS rule `.disclosure-body[hidden] { display: none; }`.
  - The main recommendation reason stays on the card (Task 15 ④ together with UI ①). The other reasons, the skills, the missing skills, the conditions and the next action are inside the toggle.
  - The audit check now asserts hidden → visible → hidden and compares card heights.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved in the sandbox build; the hosted site is not verified.
- Resolution date: 2026-12-22
- Verification and results:
  - Audit check UI①-home on the final build (desktop): card height 359 px collapsed, 642 px expanded, then collapsed again.
  - On Pixel 7, the build before the main reason was moved out of the toggle measured 306 px and 682 px.
  - The mobile home height fell from 7,180 to 5,725 CSS px in Vietnamese.
  - `tests/browser/journeys.spec.ts` passed on desktop and Pixel 7. It asserts that the main reason is visible on the first card.
- History / follow-up: none.

### ISSUE-038 - Defects found while verifying Phase 2 (pay line, company scout list, confirmations, typography)
- Related task IDs: 07, 08, 13, 15, 16
- Date discovered: 2026-12-22
- Problem: The strict sandbox audit and the screenshot review found these defects after the Phase 2 code was written:
  - The home recommendation cards showed the allowance note, or 未公開, as the pay line and never the structured pay (F2 ③).
  - The company's 募集管理 list showed neither pay nor allowance, which F2 ③ requires on list screens. Its date had no label.
  - The company's scout history used the student-side heading 企業があなたを選んだ理由. It showed 承諾後にメッセージ可能 for declined scouts. Narrow columns split names and titles mid-word, such as グエン・ミン・ア／ン.
  - Delete confirmations read 「○○ — はい、削除しますか？」 and 「○○ — 削除?」. The data-reset confirmation called scouts 招待.
  - Some places put half-width parentheses or commas after Japanese text: the major in the scout student list, profile completeness, weekly hours, the contact person, the match options, and 「(必須):」. The skill label read 自動テスト (E2E), and a result count read 5 件の結果.
  - The company panel of a listing showed the stored company-size value instead of its label.
- Cause: Confirmed: the new fields were not wired into every view, and labels written for students were reused on company pages.
- Countermeasure: All fixed; see the Phase 2 entries of ISSUE-035 and the Phase 2 session summary. Declined scouts show 「—」 in the action column.
- Responsible person/role: unassigned
- Target date: not set
- Status: Resolved in the sandbox build; the hosted site is not verified.
- Resolution date: 2026-12-22
- Verification and results: Follow-up audit on desktop, with screenshots reviewed:
  - The delete dialogs read 「学内イベント管理サイト」を削除しますか？この操作は取り消せません。 and 「Web開発インターン」を削除しますか？この操作は取り消せません。
  - The 募集管理 row reads オンライン＋対面 · 応募締切日：2027/02/15(月) 給与：月給 4,000,000 VND 手当・補足：スキル・稼働時間に応じて増額あり.
  - The scout table headings are 学生, 募集, 送信日, 回答状態 and 選定理由.
  - The scanned pages show no half-width parentheses after Japanese text.
- History / follow-up: none.

### Decisions awaiting confirmation (recorded 2026-12-12 and later, current behaviour kept)
- DEC-001 (Tasks 03 ⑤, 06 ⑥): Any self-registered company account can view student portfolios whose visibility is `companies`. There is no company verification step. Should this be accepted for the MVP?
- DEC-002 (Task 12 ③): A withdrawn application permanently blocks re-applying to the same listing, because of `unique(student_id, internship_id)`. Is that acceptable, or should re-applying after withdrawal be allowed?
- DEC-003 (Tasks 13 ⑥, 14 ①): A practical task can be sent after any scout, including pending or declined ones. Only messaging requires an application or an accepted scout. Should tasks require an application or an accepted scout?
- DEC-004 (Tasks 12, 13): The validation triggers raise errors in server or admin contexts (`auth.uid()` is null). An administrator therefore cannot correct application or scout rows directly. Is a dedicated admin procedure needed?
- DEC-005 (Task 16): `supabase/tests/rls_security.sql` is a plain SQL assertion script run with `psql` or the SQL Editor, not pgTAP, and there is no `supabase/config.toml`. Keep this approach?
- DEC-006 (Tasks 08 ③, 09 ⑤), recorded 2026-12-13: The "Đã từng đi thực tập" (`prior_intern`) experience requirement is approximated. There is no student field for internship or work history. The engine counts 2 or more projects, or an `activity`/`hackathon` achievement, as meeting it. A student with real internship experience recorded nowhere is reported as not meeting it. Options: accept the approximation; or add an internship/work-experience field (migration, profile form, matching). Current behaviour is kept until the team decides.
- DEC-007 (Task 12 ④), recorded 2026-12-13: The spec lists five application states (submitted, reviewing, interview, accepted, rejected). The app also has `withdrawn`: a student can withdraw their own application, including from `interview`. Accept this extra state, or remove it (DB check, both backends, Applications and CompanyApplications pages, triggers)?
- DEC-008 (Task 07 ①), recorded 2026-12-13: The spec lists contact information on the company profile. The app shows a company's contact person and email to a student only after one of their applications to that company reaches `interview` or `accepted`, or after they accept its scout (RLS `company_contacts_select_authorized`). Before that, students see a note saying when contact details appear. Keep this privacy rule, or show contact details to every signed-in student?
- DEC-009 (Tasks 05–08, 12–14), recorded 2026-12-22: The interview 2 summary (`[A]2回目のソリューションインタビューサマリ`, section 2 "MVP修正方針") asks for changes that `docs/MVP_SPEC.md` does not contain. Examples: desired salary, salary and skill filters, file attachments, structured company fields, scout reply templates, and practical task deadlines and criteria (the policy marks practical tasks 追加・保留). For this audit, the user asked to prioritise the interview 2 summary over the progress sheet. Which policy items are now in implementation scope, in what order, and do they need migrations and Storage? Nothing has been implemented yet (ISSUE-031 to ISSUE-035).
  - 2026-12-22 user decision: implement every item of the interview 2 revision policy, checked strictly against that document. Implementation runs in two phases: Phase 1 is frontend only; Phase 2 needs a schema migration. File attachments are stored as links (no Supabase Storage). F1⑥ (CV/GitHub import) and practical task ④⑤ stay deferred, as the policy states.
  - 2026-12-22: Phase 1 was committed as `90aa9fd`. Phase 2 is implemented with migration `20261222000100_interview2_revision.sql`, which is not yet applied to the hosted project (see the Phase 2 session summary).
  - 2026-12-22 (later): at the owner's request, the migration was applied to the hosted project and Phase 2 was pushed to `main` as `3832c14`. Vercel deployed it (see the Phase 2 session summary).
- DEC-010 (Task 07 ①, with DEC-008), recorded 2026-12-22: F2② asks for a structured HR contact method on the company profile. DEC-008 hides the contact person and email until interview, accepted application or accepted scout. Options:
  - show a public contact method and flow, such as "in-app messages after applying", and keep the personal contact gated;
  - or show contact details to every signed-in student.
  - 2026-12-22: the first option is being implemented as the reversible default (a public contact method on the company profile; DEC-008 unchanged). Confirmation is still requested.
  - 2026-12-22 (Phase 2): implemented as the public field `companies.contact_method` (up to 500 characters), shown with the selection flow. The contact person and email stay gated by DEC-008. Confirmation is still requested.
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

### 2026-12-13 — Requirement-level audit, spec gap fixes, review rounds
- **Starting point:** `main` = `origin/main` = `4f089df`, clean working tree.
- **Audit:** Every numbered requirement of Tasks 01–17 in `docs/MVP_SPEC.md`, plus cross-cutting rules from `AGENTS.md`, was checked against the code: 141 items.
  - Result before this session's fixes: 108 done, 26 partial, 7 depend on outside action (accounts, deployment, real users).
  - The audit was a multi-agent review; each partial item was checked again by a second agent.
  - One item was reclassified by that check: Task 15 ③ moved from done to partial (ISSUE-017).
- **Task IDs worked on:** 02, 04, 05, 06, 07, 09, 10, 11, 12, 13, 15, 16, 17.
- **Implementation and decisions:**
  - ISSUE-014 to ISSUE-019 (see the register).
  - Supabase-mode unit tests with a mocked client (`src/lib/supabaseBackend.test.ts`): error mapping, sign-up with email confirmation, sign-in errors, new field payloads, scout reason.
  - Deployment guide (Task 17 ④):
    - The 5 migrations; the ERD link.
    - Email confirmation and SMTP choice (step 2.7).
    - Steps to create Supabase demo data by registering through the app (section 4b).
  - `seed.sql` now also checks that RLS is enabled on every `public` table and that the `20261212000200` objects exist. The guide says it is an install check; `rls_security.sql` is the permission test.
  - Task 16 ①: the journey E2E checks that the dashboard recommends listings with reasons after the profile and a project are saved.
  - Task 17 ③: `PLAYWRIGHT_BASE_URL` runs the browser suite against a deployed demo-mode URL (README note). It must not be used against a Supabase-backed deployment.
  - New decisions for the team: DEC-006 to DEC-008.
  - Two review rounds ran over the uncommitted diff, with independent reviewers and a separate verifier for each finding. Round 1 confirmed 15 findings; after duplicates, 8 distinct problems:
    1. The log entries were missing; this update fixes that.
    2. Drafts were not cleared on sign-out from another tab.
    3. A restored draft could revert fields saved elsewhere.
    4. The conditions box contradicted `conditions_not_set`.
    5. The "contact hidden" note appeared when a company had simply entered no email.
    6. The company card lost its score when its top listing had no skill requirements.
    7. The time-zone test did not cover the date boundary.
    8. The guide over-stated what `seed.sql` checks.

    All 8 were fixed before commit. The 2 refuted findings were wording-only; one of them (the unused comparator `compareRecommendedMatches`) was aligned anyway.

    Round 2 reviewed only those fixes. It confirmed 6 findings:
    1. `tests/browser/student.spec.ts` asserted a hard-coded `http://127.0.0.1:4173/`, so a `PLAYWRIGHT_BASE_URL` run could never pass.
    2. The contact test did not prove that the sandbox releases the contact.
    3. A released contact person was hidden when the email was empty.
    4. The journey recommendation check did not depend on the saved data.
    5. and 6. Two outdated code comments.

    All 6 were fixed. One finding refuted as "not caused by the fixes" described a real older bug; it was fixed as ISSUE-020.
- **Changed files:**
  - `README.md`, `playwright.config.ts`.
  - `docs/`: `ERD.md` (new), `DEPLOYMENT_AND_USER_GUIDE.md`, `DEVELOPMENT_LOG.md`.
  - `supabase/`: `migrations/20261213000100_phase2_spec_fields.sql` (new), `seed.sql`, `tests/rls_security.sql`.
  - `src/features/`: `types.ts`, `matching/engine.ts` (+ test), `recommendations/engine.ts` (+ test), `internships/filters.test.ts` (fixture field).
  - `src/lib/`: `formUtils.ts` (moved from `src/pages/company/`) + `formUtils.test.ts` (new), `domainRules.ts`, `i18n.ts`, `database.types.ts`, `localSandbox.ts` (+ test), `supabaseBackend.ts` + `supabaseBackend.test.ts` (new).
  - `src/components/`: `Layout.tsx`, `MatchBreakdown.tsx`.
  - `src/state/AppContext.tsx`.
  - `src/pages/`: `Companies.tsx`, `Internships.tsx`, `Portfolio.tsx`, `Profile.tsx`, `Projects.tsx`, and `company/` `CompanyApplications.tsx`, `CompanyCandidates.tsx`, `CompanyInternships.tsx`, `CompanyProfile.tsx`, `CompanyScouts.tsx`.
  - `src/App.test.tsx`, `src/test/setup.ts`, `tests/browser/journeys.spec.ts`, `tests/browser/student.spec.ts`.
  - Not touched: `src/generated/`, `migration/original.html`, `scripts/extract-legacy.mjs`, the workbook.
- **Tests/verification** (final code, run sequentially):
  - `npm run build`: passed. Chunks: index 400.66 kB, react 221.70 kB, supabase 228.59 kB, router 39.13 kB, CSS 52.02 kB; no size warning.
  - `npx vitest run` (from `D:\GitHub\its2`): 8 files, 129/129 passed.
  - `npm run test:legacy`: 6/6 passed.
  - `npx playwright test --workers=1`: 6/6 passed (3 specs × desktop and mobile).
  - SQL: Docker was not used this session. The shim, the 5 migrations, `seed.sql` and `tests/rls_security.sql` ran on PGlite 0.3.16 (PostgreSQL 17.5 in WASM, with pgcrypto): seed ok, suite passed. Negative controls:
    - Without `20261213000100`: seed and the scout-reason assertion fail.
    - Without `20261209000200`: seed fails on the RLS check, and the suite fails.
    - Without `20261212000200`: seed fails, and the suite fails at the ISSUE-004 probe.
  - Mutation checks (change reverted after each): Layout load-error state, draft clearing on sign-out, the presentation-date boundary, the address payload, and swapped arguments in the sandbox contact release. Each made its test fail. The ISSUE-020 test failed before its fix.
  - One existing test needed a fixture change: the sandbox deadline-day scout now sends a selection reason (ISSUE-016). No assertion was weakened.
  - Not verified: a real Supabase project or GoTrue, multiple real devices, evaluation with real users, browsers other than Chromium, the `ja` locale by screenshot.
- **Issues:** ISSUE-014 to ISSUE-020 (found and resolved this session). ISSUE-010, ISSUE-011 and ISSUE-013 remain open.
- **Status by task** (changes this session; others as in the 2026-12-12 summaries):

  | Task | Status |
  |---|---|
  | 02 | ① ERD added. ⑤ demo data: sandbox done; Supabase demo data is a documented manual step. ③ still needs the real project (ISSUE-011). |
  | 04 | ⑦ load, empty and error states now distinct; drafts preserved; pages wait for the account's data (ISSUE-020). |
  | 06 | ② technologies added; ⑦ evidence wording corrected. |
  | 07 | ① address added; contact rule awaits DEC-008. Presentation time fixed. |
  | 09, 10 | Wording and audience fixed; `prior_intern` awaits DEC-006. |
  | 11, 13 | Scout reason enforced on the server; no scout button for private students. |
  | 12 | ⑤ interview time fixed; `withdrawn` state awaits DEC-007. |
  | 15 | ③ order fixed. |
  | 16 | ① journey covers recommendations in demo mode. ①②③⑤ on the real database and with real users are still open. ② a single company test using the newly posted listing end to end is not written. ④ a human usability review is open. |
  | 17 | ④ guide updated. ①②③⑤ blocked on deployment (ISSUE-011). |

- **Remaining work and decisions needed:**
  - ISSUE-011 steps by the owner. Target in the spec: the URL is ready before the 16/12 class (Task 17 ⑤).
  - Answers to DEC-001 to DEC-008.
  - Task 01 ③: the owner confirms on GitHub that teammates accepted their invitations.
  - Process note: Phase 2 commits, including this one, went to `main` by fast-forward without a teammate PR review, at the owner's explicit request. Teammates can review the commits afterwards (for example on GitHub's commit view) and record the result.
- **Suggested spreadsheet notes:**
  - N: Spec gaps from the requirement-level audit fixed for Tasks 02, 04, 06, 07, 10, 12, 13, 15. Tasks 16 and 17 still need the real Supabase/Vercel setup and user evaluation.
  - O: ISSUE-014 to ISSUE-020 (missing fields/ERD, time-zone shift, scout reason, recommendation order, matching texts, load-error/draft handling, empty profile form after login) found and fixed the same day, with tests.
  - P: DEC-006 (`prior_intern` approximation), DEC-007 (`withdrawn` state), DEC-008 (contact visibility) need the team's confirmation.
- **Git:**
  - Committed on `feat/phase2-audit-gap-fixes`.
  - Meanwhile `origin/main` had moved to `8fea501`, a one-line README edit pushed by a teammate. The branch was rebased onto it and that edit was kept unchanged; it only touches README line 3.
  - Then `main` was fast-forward merged and pushed to `origin` at the owner's explicit request.

### 2026-12-12 — Repository sync and production status check
- **Task IDs:** 02–15 (implementation status reviewed), 16 and 17 (verification).
- **Repository:** `git pull --ff-only origin main` advanced local `main` from `2ae3646` to `8fea501`, matching `origin/main`. No product code changed in this session.
- **Tests:** In a clean export of `8fea501` without local environment files, `npm ci --ignore-scripts` and `npm run build` passed; `npm test` passed 98/98; `npm run test:legacy` passed 6/6; `npx playwright test --workers=1` passed 6/6 on desktop and mobile Chromium in sandbox mode.
- **Status:** The five MVP feature groups are implemented. Task 16 is partially verified: local demo flows pass, while real Supabase, cross-device sync and user evaluation remain unverified. Task 17 remains open under ISSUE-011; no confirmed production URL or live two-role smoke test.
- **Remaining work:** Obtain the production URL from the project owner and verify the production Supabase setup, real sign-in and cross-account workflows. Prior pending decisions remain unchanged.
- **Changed file:** `docs/DEVELOPMENT_LOG.md`.

### 2026-12-12 — Live Vercel deployment mode check
- **Task IDs:** 16, 17.
- **Verification:** The public `/login` page returned HTTP 200 and Chromium rendered the Japanese local-demo badge (`ローカルデモ環境`). No `/auth/v1` or `/rest/v1` requests occurred during this page check. The deployed main JS asset returned HTTP 200 and its SHA-256 matched the local sandbox build of `8fea501` exactly.
- **Status:** Vercel frontend verified live; this deployment uses the browser-local sandbox. Real Supabase Auth, shared database and two-role production flows remain unverified (ISSUE-011).
- **Remaining work:** Confirm the production Supabase project and migrations, configure Vercel build variables, redeploy, and then verify the two-role flow.
- **Changed file:** `docs/DEVELOPMENT_LOG.md`.

### 2026-12-13 — Supabase status and browser storage assessment
- **Task IDs:** 02, 03, 12–14, 16, 17.
- **Verification:** On the live Vercel demo, an isolated Chromium test submitted a synthetic application with all non-GET requests and backend API paths blocked. The marker appeared in the same browser profile's local storage and was absent from a fresh profile; no blocked requests were attempted. No real data or remote writes.
- **Status / ISSUE-011:** The public Vercel deployment and tracked code provide no Supabase project endpoint to check. Whether a separate Supabase project exists, is active, or is paused remains unverified. A public Project URL/ref or the owner dashboard status is needed.
- **Assessment:** Browser-local data is viable for a single-browser demo with synthetic data. It does not provide the shared database or authorization required by the MVP. Recommend distinct demo and connected environments without automatic data import or fallback; no architecture change made.
- **Changed file:** `docs/DEVELOPMENT_LOG.md`.

### 2026-12-13 — Five demo sign-ins verified on Vercel
- **Task IDs:** 02, 03, 16, 17.
- **Verification:** A Playwright smoke check on the public `/login` page passed 5/5 existing sandbox accounts in separate Chromium contexts: three students reached `/` and two employers reached `/company`. Backend API paths and non-GET requests were blocked; none were attempted.
- **Status:** The five demo accounts are available for immediate use. No new accounts or product changes; real Supabase authentication and shared data remain unverified under ISSUE-011. No new significant issue.
- **Changed file:** `docs/DEVELOPMENT_LOG.md`.

### 2026-12-14 — Final demo stabilization and Japanese E2E verification
- **Task IDs worked on:** 03, 04, 05, 06, 08, 09, 10, 11, 12, 14, 15, 16, 17.
- **Implementation and decisions:**
  - Verified `origin/main` is at `931779b`, matching local `main` and `fix/final-presentation-stabilization`. Preserved all prior OpenCode changes on the working branch without committing, pushing, or resetting.
  - Completed fixes for ISSUE-021, ISSUE-022, ISSUE-023, and ISSUE-024:
    - Interview lifecycle (`src/features/applications/interview.ts`, `formUtils.ts`, `localSandbox.ts`, `CompanyApplications.tsx`, `CompanyDashboard.tsx`, `Home.tsx`, `Applications.tsx`): required valid future date/time when scheduling `interview`, rejected impossible calendar dates and unsafe location URI schemes (`javascript:`, `data:`, `vbscript:`, `ftp:`, `file:`), preserved historical past timestamps on unrelated edits, excluded past/invalid interviews from upcoming dashboard actions, and preserved ISSUE-015's UTC+07 wall-clock round-trip.
    - Application guidance & validation (`AppContext.tsx`, `Layout.tsx`, `MatchBreakdown.tsx`, `Internships.tsx`, `Matching.tsx`, `Login.tsx`, `Profile.tsx`, `Projects.tsx`, `CompanyProfile.tsx`, `CompanyInternships.tsx`, `ui.tsx`, `styles.css`): explicit `noticeIsError` (`role="alert"` + error icon), `noValidate` + localized accessible validation feedback in `ja`/`vi`, separated status-derived guidance from company notes, suppressed duplicate apply advice for already-applied listings, and fixed logout-from-`/portfolio` -> company login redirect.
    - Matching/recommendation & candidate search clarity (`CompanyCandidates.tsx`, `MatchBreakdown.tsx`, `Profile.tsx`, `Portfolio.tsx`, `i18n.ts`): added 540 complete `ja`/`vi` namespaced keys, replaced ambiguous `応募可能` with `MatchFitBadges` (`応募受付中`/`条件一致`/`条件に注意あり`), added recommendation ordering explanation, clarified project-evidenced (1 pt) vs declared/achievement-only (0.5 pt) rules without changing weights, and indexed achievement skill tags/titles/aliases in candidate search.
  - Updated `App.test.tsx` (lines 234, 414–419) and `tests/browser/phase2-flows.spec.ts` (line 61) for the new `role="alert"` error toast and required interview date rule; added targeted unit, component, and Playwright E2E regression tests (`interview.test.ts`, `demo-journey.spec.ts`).
- **Changed files:**
  - `src/features/applications/interview.ts` (new), `src/features/applications/interview.test.ts` (new)
  - `src/components/`: `Layout.tsx`, `MatchBreakdown.tsx`, `ui.tsx`
  - `src/lib/`: `formUtils.ts`, `formUtils.test.ts`, `i18n.ts`, `localSandbox.ts`, `localSandbox.test.ts`
  - `src/pages/`: `Applications.tsx`, `Home.tsx`, `Internships.tsx`, `Login.tsx`, `Matching.tsx`, `Portfolio.tsx`, `Profile.tsx`, `Projects.tsx`
  - `src/pages/company/`: `CompanyApplications.tsx`, `CompanyCandidates.tsx`, `CompanyDashboard.tsx`, `CompanyInternships.tsx`, `CompanyProfile.tsx`
  - `src/state/AppContext.tsx`, `src/styles.css`, `src/App.test.tsx`
  - `tests/browser/`: `demo-journey.spec.ts` (new), `phase2-flows.spec.ts`, `journeys.spec.ts`, `student.spec.ts`
  - `docs/DEVELOPMENT_LOG.md`
- **Tests/verification** (final code, run sequentially from `C:\Users\HP\Documents\20261\4-its\web\project`):
  - `npm run build`: Passed (exit 0; chunks: index 413.26 kB, react 221.70 kB, supabase 228.59 kB, router 39.13 kB, CSS 52.13 kB; no chunk-size warning).
  - `npm test`: Passed (9 files, 142/142 tests).
  - `npm run test:legacy`: Passed (6/6 tests).
  - `npx playwright test --workers=1` (with `BypassSandbox: true` for loopback port binding): Passed (8/8 tests across desktop Chrome and mobile Pixel 7, including full 22-step Japanese demo journey in `Asia/Ho_Chi_Minh` + `en-US` locale with `94% -> 100%` score recalculation and `2027-01-15T14:00` double-save round-trip).
  - Visual verification: Reviewed 10 full-page Japanese desktop screenshots (login, student home initial & updated, profile, project edit, portfolio, internship detail before & after, company applications, student applications); no layout breaks, untranslated essential UI, or misleading labels.
  - Not verified in this session: Supabase production Auth/RLS/cross-device sync (intentionally out of scope for Local Sandbox final demo; remains open under ISSUE-011).
- **Issues:** ISSUE-021, ISSUE-022, ISSUE-023, ISSUE-024 resolved and verified in Local Sandbox mode. ISSUE-011 remains open.
- **Status by task:** Tasks 03–16 stabilized and verified for Japanese Local Sandbox live presentation; Task 17 (connected Supabase/production cross-device deployment) remains open under ISSUE-011 and is intentionally deferred for the single-laptop university presentation.
- **Remaining work / decisions needed:** Commit/push/deploy only after owner review; rehearse the Japanese demo once on the presentation laptop in a clean browser profile.
- **Suggested spreadsheet notes:**
  - N: Đã ổn định hoàn toàn luồng demo tiếng Nhật (Local Sandbox) cho các nhóm tính năng 1–5; vượt qua build, 142/142 unit/component test, 6/6 legacy test và 8/8 Playwright E2E desktop/mobile.
  - O: Đã xử lý ISSUE-021–024 (validate lịch & địa điểm phỏng vấn, tách hướng dẫn trạng thái với ghi chú doanh nghiệp, sửa toast lỗi và i18n validation, tách nhãn nhận hồ sơ/khớp điều kiện, bổ sung tag thành tích vào tìm ứng viên, sửa chuyển hướng khi đăng xuất từ `/portfolio`). ISSUE-011 (Supabase production & đồng bộ đa thiết bị) giữ nguyên trạng thái mở ngoài phạm vi demo.
  - P: Demo cuối kỳ sử dụng 1 laptop, 1 trình duyệt ở chế độ Local Sandbox tiếng Nhật (`gakusei` → `sakura` → `gakusei`).

### 2026-12-18 - Task 01: fresh local checkout
- **Task IDs:** 01 (repository and local development setup).
- **Work:** At the user's request, removed the previous local `its2` checkout and cloned `https://github.com/minhaye/its2.git` into `D:\ITSS\its2`. No product code changed.
- **Verification:** `origin` points to the requested repository; local `main`, `origin/main` and the remote default HEAD observed during cloning all resolve to `99aa2a495ee7cc33b10f5bf24e6db59cfc1af202`. Working tree was clean before this required log entry.
- **Changed files:** `docs/DEVELOPMENT_LOG.md` (session record only).
- **Tests:** Build, application tests and database checks were not run; this session only replaced the checkout. Local dependencies and environment files have not been recreated.
- **Issues:** No new product issue discovered; existing issue statuses were not reassessed. Windows denied renaming the staging clone, so a fresh direct clone into the final path was used and verified.
- **Cleanup approval / outcome:** Automatic approval review initially rejected the broader cleanup. After the user explicitly confirmed the exact five-item list on 2026-12-18, deleted `.tools`, `.npm-cache`, `.its2-refresh-20261218`, `BuocDau-MVP.zip` and `hust-intern-mvp.tar.gz` within `D:\ITSS`. Verified that `D:\ITSS` now contains only the new `its2` checkout. No remote service or database mutation performed.
- **Remaining work / blocker:** None for the requested repository replacement and local cleanup. Dependency installation, environment setup and application execution were not requested or verified.

### 2026-12-18 - Task 01: add the supplied local environment file
- **Task IDs:** 01 (local environment setup).
- **Work:** At the user's explicit request, copied the supplied `env.download` into the project as `.env.local`, following the filename documented in README. No environment values were inspected, logged or changed; no existing environment file was overwritten.
- **Verification:** Destination file exists and `git check-ignore -- .env.local` confirms that Git ignores it. `.env.example` and product code remain unchanged.
- **Changed files:** `.env.local` (ignored) and `docs/DEVELOPMENT_LOG.md` (session record).
- **Tests / status:** File placement and Git exclusion verified. Application startup, build and backend connectivity were not tested. No new significant issue; no blocker for the requested file addition.

### 2026-12-18 - Tasks 01, 16: local startup and connection check
- **Work:** Installed the lockfile dependencies with `npm ci --ignore-scripts --no-audit --no-fund`, prepared Playwright Chromium, and started `npm run dev -- --port 5173 --strictPort`. The development server is left running at `http://127.0.0.1:5173`.
- **Verification:** An isolated Chromium context rendered `/login` with HTTP 200 and a visible login form. Runtime backend mode is `demo`, `isSupabaseConfigured=false`, and the Vietnamese badge identifies the local demo. Zero page errors and zero failed requests. No Auth/Data API probe was attempted without a configured client; no account login, email or database mutation.
- **Build:** `npm run build` passed (TypeScript plus Vite, 130 modules). The live connection probe was the focused browser check; the broader unit/E2E suites were not run.
- **Changed files:** `docs/DEVELOPMENT_LOG.md` only among tracked files. Dependencies, generated legacy assets, build output and sanitized connection-check report/screenshot are ignored. Existing `.env.local` values and product code were not modified.
- **Issue / remaining work:** Updated ISSUE-011 rather than adding a duplicate. The frontend needs valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` values before Auth, database access or schema compatibility can be checked. No connection success is claimed.

### 2026-12-18 - Tasks 01, 02, 03, 16: connect the supplied Supabase project
- **Implemented:** Appended only the known public frontend URL/key to ignored `.env.local`; existing environment values were not read or overwritten. The app now selects the Supabase backend. Fixed migration privilege scope under ISSUE-025 on local branch `chore/connect-supabase`; no commit, push or deploy.
- **Remote verification (read only):** Local login rendered with HTTP 200 and the Supabase badge; Auth settings returned HTTP 200, with zero browser page errors/failed requests. A trusted-TLS PostgreSQL READ ONLY transaction verified nine legacy RLS-enabled tables, the separately named legacy Auth trigger and no colliding public function names. The five sampled new table names are absent from the Data API (`PGRST205` / 404).
- **Local verification:** `npm run build` passed after configuring Supabase (130 modules). Original migration negative control reproduced loss of unrelated grants. Patched migrations plus install checks and the complete SQL RLS suite passed on isolated PGlite 0.3.16 + pgcrypto + an Auth shim; repeated successfully with the exact prepared transaction. Result: 21 new tables, 26 skills, legacy grants preserved, zero fixture Auth users after rollback. Docker was unavailable, so this is WASM PostgreSQL verification, not hosted Supabase Auth/RLS verification.
- **Changed files:** `.env.local` (ignored), `supabase/migrations/20261209000200_phase2_rls_and_grants.sql`, `docs/DEVELOPMENT_LOG.md`. Tool dependencies/helpers are ignored under `node_modules/.cache/supabase-preflight`; sanitized reports and reviewable `supabase-migration-preview.sql` / `supabase-migration-plan.json` are ignored under `test-results`.
- **Remaining work / decision:** Owner approval is required to apply the prepared five-migration transaction (21 tables, RLS/RPC/Auth trigger and 26 canonical skills) to the existing remote project. It creates no Auth accounts, sends no email and verifies preservation of legacy table rows and permissions. Existing accounts/legacy data are not converted to the new schema. Until this approval and application, the connection works but the new app's database is not ready for account journeys.

### 2026-12-18 - Tasks 02, 03, 16: replace the legacy Supabase app schema
- **Latest owner decision:** The user authorized removing the old Supabase application code to fit the current project. Preserve Supabase core schemas and existing Auth users/passwords; initialize new profiles with their existing application roles. The initial proposal included dropping the nine legacy tables, but deletion of their business data was not clearly authorized (see review outcome below).
- **Audit:** The old app has ten synthetic companies, 35 jobs, two projects, five account rows, two memberships and five student rows. Auth has three student and two company accounts. Schema-only catalog export supplies the isolated test fixture; no user rows or password hashes were exported.
- **Local verification before remote change:** The exact replacement transaction passed against the actual legacy schema-only fixture in PGlite plus five synthetic existing Auth users whose company roles reside only in `itss_accounts`. Verified 21 new tables, 26 canonical skills, three student profiles, two owned company profiles, all legacy objects removed and all five Auth UUIDs/roles retained. The complete repository SQL RLS suite also passed with those existing accounts, rolling its Auth fixtures back to the original five.
- **Prepared artifacts:** Ignored `test-results/supabase-replacement-preview.sql`, `supabase-replacement-plan.json`, and `supabase-replacement-preflight.json`. Replacement uses one transaction, exact object names, RESTRICT instead of CASCADE, collision checks, Auth-user/role checks and schema installation assertions. Remote execution has not yet occurred at this log entry.
- **Automatic review outcome:** Remote execution of the initial DROP-table transaction was rejected before execution because removing old code did not clearly authorize irreversible deletion of the ten companies, 35 jobs and related business data. No remote change occurred. The safer revision moves the nine existing tables intact into locked schema `itss_legacy_archive_20261218`, removes their active RPCs/policies/triggers/private helper code, and installs the current schema.
- **Safer revision verification:** `supabase-archive-replacement-preview.sql` contains no DROP TABLE or CASCADE. It passed the actual legacy schema-only fixture, five-account role migration, archive row-count preservation and app-role access-denial checks, plus the complete SQL RLS suite. Result: 21 active tables, nine archived tables, five preserved Auth accounts (three student/two company), with fixture rollback verified. The original destructive proposal will not be executed.
- **Remote result:** The archive-preserving transaction committed successfully. PostgreSQL reports 21 active RLS-enabled tables, 26 skills, three student profiles, two owned companies and five retained Auth users. Only the new Auth trigger remains; six legacy public RPCs and `itss_private` were removed. All nine archived tables retain their audited row counts (including ten companies, 35 jobs and two projects); app roles have no archive schema usage.
- **Browser verification in progress:** Three student accounts passed login, database reads, role routes and local-session sign-out. The initial company check assumed student profiles were private, but the schema default is `companies`, which intentionally permits company access. Final checks will probe the owner-only `profiles` table instead; no authorization rule is weakened.

### 2026-12-18 - Tasks 02, 03, 16: seed data from the current repository
- **Authorization and source:** The user explicitly requested uploading the current project's data, ignoring previous database content, and authorized all necessary schema changes to fit this project. Source is the pure static `createSandboxSeed()` function bundled from `src/lib/localSandbox.ts`; no browser storage, archive rows or local environment secrets are read.
- **Plan:** Reuse the five dedicated test Auth identities, replace their newly initialized profile/company content with repository fixtures, and add two student/one company Auth account for the remaining source actors. Source roles map to actual Auth UUIDs and existing owned company UUIDs. Passwords of existing accounts remain unchanged; new accounts are confirmed administratively without email.
- **Local preparation:** Repository seed and existing SQL RLS suite passed with eight actor fixtures. ISSUE-026 documents the single required supporting Scout. Import runs with triggers/RLS enabled in one business-data transaction and refuses to overwrite any pre-existing business records.
- **Status:** Supabase CLI metadata verified the existing authenticated session and target project. Remote account creation and seed import have not yet run at this entry.
- **Hosted outcome:** Created the remaining three synthetic Auth accounts using the official Auth Admin API, confirmed individually without email. Existing five passwords are unchanged. The tested business-data transaction then committed: eight profiles, five student profiles, three companies/owner memberships, 26 skills, 21 student skill links, four projects, two achievements, five internships, one saved listing/application/conversation/message/task/evaluation, three Scouts and seven trigger-generated notifications. All three original fixture notification targets matched. No archived business rows were used.
- **Evidence and handling:** Sanitized counts and Auth UUID bindings are in ignored `test-results/repository-seed-applied.json`; new test credentials are in a separate ignored local file and are not recorded here. Added `supabase/.temp/` to `.gitignore` for generated CLI metadata. Connected browser checks are in progress; no commit, push or deployment.
- **Final connected verification:** Passed 8/8 accounts (five students, three companies) using actual Supabase Auth and Data API through the Vite frontend. All accounts read exactly 26 skills, three companies and five internships. Each actor's portfolio and interaction counts match its source fixture; the beginner has zero projects. Owner-only `profiles` reads exclude another account for all eight actors. All 24 tested feature-route renders, wrong-role redirects and local-session sign-outs passed, with zero JavaScript page errors and zero Supabase HTTP errors. Opening the sample conversation exercises its normal read-marking RPC; no applications, Scouts, tasks or messages were sent by the browser checks. Sanitized evidence: ignored `test-results/connected-accounts-check.json` and per-account screenshots. Reviewed the student message and company task screenshots.
- **Final changes / checks:** Updated `.gitignore`, the scoped RLS/grants migration, `docs/DEPLOYMENT_AND_USER_GUIDE.md` (connected account mapping and setup state), and this log. `.env.local`, generated CLI metadata and local test credentials are confirmed Git-ignored. `npm run build` passed after connecting the public configuration (130 modules); only documentation/Git-ignore edits followed the earlier build. The current SQL/seed passed the complete isolated SQL RLS suite, followed by the hosted import and browser checks above. No frontend source changes, commit, push, email or deployment.
- **Status / remaining scope:** Requested local Supabase setup, schema compatibility and repository sample upload are implemented and verified for the checks above. ISSUE-025 and ISSUE-026 are resolved. ISSUE-011 stays open for production deployment and full desktop/mobile mutation/cross-device acceptance; these are not claimed complete or prerequisites for running this local setup. Development server remains at `http://127.0.0.1:5173`.

### 2026-12-18 - Tasks 02, 03, 12, 14, 16: fresh connection health checks
- **Request / scope:** Recheck current connections for failures. Preserved the existing working changes; did not read or overwrite `.env.local`. Used the previously supplied public project details and synthetic test credentials in memory. No schema/data import, account creation, email, commit, push or deployment.
- **DNS / PostgreSQL:** Both public API and session-pooler hosts resolved through IPv4; local `/login` returned HTTP 200. Trusted-CA PostgreSQL pooler connection completed in 1,425 ms using TLS 1.3, with query round trips of 230/230/230 ms. A READ ONLY transaction confirmed all 21 active tables have RLS, eight Auth users have eight profiles with no missing profile/wrong company role, the expected repository data counts remain intact, and anon/authenticated/service-role app access to the archive schema remains denied. ISSUE-027 records the separate backend SSL finding.
- **Auth / Data API:** All eight synthetic accounts passed fresh sign-in, server-side `getUser`, row ownership checks, current-session sign-out and all 21 table endpoint probes each (168 total). Token refresh plus an authenticated follow-up read passed for both roles. Auth settings and the anonymous 26-skill catalog returned HTTP 200; unauthenticated access to `profiles` was correctly denied with HTTP 401. Across 207 measured API requests, there were zero transport failures, timeouts, HTTP 5xx or 429 responses; the single 401 was the deliberate denial probe. Median 317 ms, p95 404 ms, maximum 960 ms in this run; these measurements are not a load benchmark.
- **Browser integration:** Two simultaneous isolated Chromium contexts (student and company) passed real login, token refresh, normal conversation read-marking RPC, session persistence after F5 and authenticated data reload. Both read the same application, conversation and message IDs from Supabase. The student's background inbox polling returned HTTP 200. Both contexts signed out their current session successfully. Zero JavaScript page errors, failed network requests or Supabase HTTP errors, including the cross-origin requests.
- **Result / remaining scope:** Functional connectivity checks passed. One confirmed configuration finding remains open: database SSL enforcement is disabled (ISSUE-027); changing it would reconnect pooled clients, so this test did not change the setting. Full P0 creation/update journeys, production Vercel configuration and load testing were not run. No new product-code failure was found. Build/unit suites were not repeated because this session changed no application code or dependencies.
- **Changed files / evidence:** Only this log changed among tracked files during this request. New test helpers stay ignored under `node_modules/.cache/supabase-preflight/`. Sanitized reports stay ignored under `test-results/connection-health-{summary,api,postgres,browser,ssl-settings}.json`; the summary records functional success separately from the configuration finding. The pre-existing migration, guide and `.gitignore` changes are preserved.

### 2026-12-18 - Tasks 01, 02, 03, 16: prepare changes for GitHub
- **Request:** Commit the Supabase integration changes, merge into `main` and push to the configured `minhaye/its2` repository. At preparation time remote `main` was `99aa2a4`, identical to local `main` and the working branch base.
- **Changes:** Scoped migration privilege reset to the current app tables, ignored generated Supabase CLI metadata, documented the connected test environment, and recorded the connection and test results. Local environment and test credential files remain ignored.
- **Validation:** `npm run build` passed (130 modules). `npm run test:legacy` passed 6/6. A normal `npm test` with Supabase configured failed 31 demo UI tests (111 passed); after selecting demo mode only for the test process, Vitest passed 142/142 (ISSUE-028). SQL and hosted connection evidence is recorded in the preceding sessions. No new application implementation was introduced in this Git preparation.
- **Remaining:** Commit, merge and push were pending at this log entry. Production deployment has not been verified; database SSL enforcement remains open under ISSUE-027.

### 2026-12-21 - Tasks 01, 02, 03, 12, 16, 17: use Supabase and prepare easy test accounts
- **Request / Git:** Fast-forwarded local `main` from `bf50f05` to `59bb0e6` from `minhaye/its2` and created `feat/supabase-only-demo-accounts`. Owner requested a separate pushed branch and will merge manually; no merge into `main` was performed.
- **Implementation:** The backend factory always uses Supabase; `RequireSupabase` prevents the app from mounting when URL/key configuration is missing and shows a bilingual connection message. Existing sandbox fixtures remain available only to tests. Explicitly injected the sandbox in component tests so normal Vitest runs are independent of local Supabase config (ISSUE-028). Added configuration-guard and factory tests and updated README/deployment guidance (ISSUE-029). No `.env.local` contents were read or changed.
- **Hosted sample data / accounts:** A read-only check confirmed the previously imported repository fixtures still existed (five student profiles, three companies, five internships and four projects). Created three new student and three new company Auth test accounts through the Admin API, individually confirmed without sending email, keeping existing accounts intact. Copied existing synthetic profiles, skill links, project/achievement evidence and one listing with skills per company into the new accounts in one guarded transaction. The exact seed and the complete SQL RLS assertion suite first passed on isolated PGlite with an Auth shim. Triggers and RLS remained enabled; no old data was reset. New test credentials are kept in an ignored local file and are not logged here.
- **Verification:** `npm run build` passed (131 modules); `npm test` passed 145/145 across 11 files with Supabase configuration present; `npm run test:legacy` passed 6/6. A separate production build with empty Supabase variables showed a bilingual alert, no login form, no sandbox initialization, no Supabase request and zero page errors in Chromium. Six new accounts passed real browser sign-in, role-specific data reads, ownership denial, refresh and sign-out with the configured local frontend; each new student has a sample project and each company owns a sample listing. A real cross-role smoke test created a synthetic application from the first new student to the first new company's listing; the company changed it to `reviewing`, and the student read the updated status and matching conversation. The test application remains as a useful sample.
- **Test observations / limits:** The first browser run started before the local Vite server was running and failed at connection; after startup, five accounts passed and one encountered a browser page error while test extraction was running concurrently. Repeating all six after extraction completed passed. The old Playwright suite assumes sandbox mode and was not run against the live database because it creates accounts and mutates data; it needs adaptation for a safely isolated Supabase test environment. Deployed Vercel configuration and production URL were not checked or changed. Database SSL enforcement remains open under ISSUE-027.
- **Artifacts / next step:** Test account passwords and sanitized browser/seed reports are stored only in ignored `test-results/`; test helpers are under ignored `node_modules/.cache/`. At this entry the final commit, push and merge-conflict check were still pending. The user must merge the branch and ensure Vercel has both public Supabase build variables before redeploying.

### 2026-12-21 - Tasks 01, 02, 03, 16: local connected smoke check
- **Request / scope:** Run the current branch locally and check it. Confirmed the existing local Vite server responds at `http://127.0.0.1:5173/login` with HTTP 200; it remains available for the user. Current branch is `feat/supabase-only-demo-accounts` at `ac6c543`.
- **Verification:** Fresh Chromium checks passed for all six synthetic accounts, three students and three companies, using real Supabase Auth/Data API. Each account reached its role-specific home, read shared companies/internships and its own portfolio or listing, was denied access to another user's owner-only profile, retained its session after reload and signed out. No browser page errors, failed requests or Supabase HTTP errors were reported by the completed run.
- **Changes / limits:** This log is the only tracked file changed in this check. No business data was written. Build and automated suites were not rerun because no application code changed since the 145-test/build verification recorded above. Full mutation journeys and Vercel deployment were not rechecked. No new issue discovered.

### 2026-12-21 - Tasks 02, 03, 07, 16: Vietnamese text repair and interface review
- **Request / finding:** User reported damaged company text in the local web UI. Confirmed that the previous six-account setup had saved Vietnamese characters as literal `?`; ISSUE-030 records the cause and fix. The agent's earlier success checks validated counts and roles but did not validate the account names, which missed this defect.
- **Remediation:** Repaired six profile display names, three company names, three company contact names and the corresponding six Auth metadata records on the supplied Supabase test project. Existing account IDs, passwords, other metadata and unrelated records were preserved. PostgreSQL changes were guarded by exact-value/ownership checks in one transaction; Auth metadata was updated using the official Admin API. Verified a Unicode parameter round-trip and checked the final account fields independently. Scripts and sanitized reports remain in ignored local test directories.
- **Review / tests:** Scanned 85 public text columns for replacement characters and suspicious question marks; the only six matches were valid notification link query strings. Four fresh Chromium contexts exercised student/company interfaces on desktop/mobile, 36 total route visits, Vietnamese labels and Japanese language switching. No visible alerts, main-content replacement characters, horizontal viewport overflow or Supabase HTTP/page errors in that scope. Reviewed the corrected company detail screenshots. `npm test` passed 146/146; `npm run build` passed. Added a regression test in `src/App.test.tsx`; no production UI or font changes were needed.
- **Status / limitations:** ISSUE-030 resolved for the identified fixtures. Japanese user-authored fixture content remains in Japanese when the Vietnamese UI is selected, as specified by AGENTS.md. E2E write paths and deployed Vercel were not reverified in this review. The previously noted pooler-to-Postgres SSL-enforcement configuration (ISSUE-027) remains open. Changes to this log and the regression test are local and uncommitted; no push or merge.

### 2026-12-21 - Tasks 02, 16: export complete project data for owner review
- **Request / scope:** Export all available application data. Used one PostgreSQL `REPEATABLE READ READ ONLY` transaction to capture the current 21 public tables and non-secret account identity fields, together with the nine separately archived old application tables. The archive remains separate and is not part of the active application. No database or Auth records were modified, and no password/hash, tokens or keys were exported.
- **Result:** Current snapshot contains 14 account identities, eight student profiles, six companies, eight internships, seven projects, four achievements, 26 skills, two applications, three scouts, two conversations, one message and one task; it also contains every row from the remaining public join, contact, membership, evaluation, saved and notification tables. The separate archive contains ten old companies, 35 old jobs, five old students, two old projects and all rows from the remaining archived tables. Counts represent the snapshot, not a claim that all records are currently visible to every role.
- **Artifacts / verification:** Saved complete UTF-8 JSON and interactive HTML files separately for current and archived data under ignored `test-results/`. Preserved PostgreSQL date/timestamp strings rather than converting calendar dates through JavaScript timezone handling. Opened both HTML files in Chromium: 22 current sections and nine archive sections expanded successfully, UTF-8 encoding and zero page errors. The files contain business data and are not committed. No app code changed, so build/tests were not repeated. No new significant issue.

### 2026-12-21 - Tasks 01, 03, 17: inspect deployed configuration error
- **Request / finding:** User reported the bilingual connection-configuration screen on `https://its2-omega.vercel.app/`. Read-only Chromium verification returned HTTP 200 and showed the same alert before any login form or Supabase request. The deployed frontend's public script did not contain the expected Supabase project reference or a publishable-key prefix. The app's configuration guard is displayed when the Vite Supabase URL/key is absent or the URL has an invalid format. This establishes the observed deployed build lacks a usable configuration; the dashboard's current values and which individual variable is missing were not inspected.
- **Guidance / status:** The `.env.local` file is ignored and is not automatically uploaded by Git. The project owner must set the two public Vite variables for the appropriate Vercel environments and redeploy so they are compiled into a new frontend build. Vercel project settings and deployment were not changed; no access to that project was established. ISSUE-011 remains open for connected production verification; ISSUE-029's fail-closed guard is behaving as implemented. No credentials were recorded.
- **Verification / limits:** Checked the local guard and Supabase configuration code, fetched the public deployment, and verified the browser result on a mobile-sized viewport. No login, database write, new code, build or deployment. Existing uncommitted export log work was preserved.

### 2026-12-21 - Task 04: remove Supabase connection badge
- **Request / implementation:** Hid the Supabase connection badge from the login header and authenticated layout while preserving the sandbox-only badge used by component tests. Japanese/Vietnamese controls and backend selection remain unchanged. Work is on `fix/remove-connection-badge`; the owner subsequently requested merge to `main`.
- **Verification:** `npm run build` passed (131 modules). In Chromium against the local frontend and real Supabase, student and company logins passed; the badge was absent on login and home, both language controls remained present, no page errors occurred, and backend mode remained `supabase`. The first smoke attempt found the Vite server stopped; it passed after starting the server at `http://127.0.0.1:5173`. No business data changed. No new product issue discovered.
- **Remaining at this entry:** Commit, merge and push were not yet performed. The preceding uncommitted export and deployment-check log entries were preserved.

### 2026-12-22 - Tasks 01–17: strict audit against the interview 2 revision policy
- **Request / Git:**
  - Fast-forwarded local `main` from `450f883` to `fb5908c`. The remote branch `feat/supabase-only-demo-accounts` was fetched but not checked out.
  - The user asked for a strict pass/fail audit for a Japanese audience. Two user-supplied PDFs were used:
    - `MVP資料_水2_イチイチ - [A]2回目のソリューションインタビューサマリ.pdf`, section 2 "MVP修正方針" (given priority);
    - `[A] MVP(Phase2)開発進捗管理シート (1).pdf`.
  - Audit only: no application code changed.
- **Method:**
  - Static inspection of code, schema and locales.
  - The standard build and unit suites.
  - Static i18n key and dictionary checks.
  - The stock Playwright suite plus an extra policy audit spec, both run against a separately built sandbox bundle. The bundle was built with the Vite JS API from the session scratchpad, the backend factory was swapped for the local sandbox, and dummy public values pointed at the unreachable `127.0.0.1:9`. No hosted data was written.
  - A read-only HTTP and Chromium check of the live `/login` page.
- **Results:**
  - `npm run build` passed (131 modules).
  - Vitest run from `D:\GitHub\its2` passed 146/146 across 11 files. `npm test` from Git Bash on `d:\` fails as described in ISSUE-010.
  - `npm run test:legacy` passed 6/6.
  - The stock Playwright suite on the sandbox build (`--workers=1`) passed 8/8 in 1.8 min.
  - The policy audit spec passed 4/4 on desktop and Pixel 7 (ja-JP, Asia/Tokyo). It recorded zero page errors and zero console errors, no external requests other than fonts, and no horizontal overflow on student or company pages.
  - i18n: 540 namespaced keys with ja and vi values and no missing key. One vi string contains 「・」 (ISSUE-035).
- **Policy verdicts:** 25 items assessed. Details are in ISSUE-031 to ISSUE-035.
  - Implemented (7): F1①, F2⑤, F4①④⑥, UI④⑤. All seven already existed before interview 2.
  - Partial (8): F1④⑤, F2①③, F4②, UI②③, practical task ②.
  - Not implemented (10): F1②③, F2②④⑥, F4③⑤, UI①, practical task ①③.
  - Not assessed (3): deferred by the policy (F1⑥, practical task ⑤), and a process item that cannot be checked in code (practical task ④).
  - Secondary Q-analysis notes:
    - F3 already shows per-skill points, weights and improvement actions, but the skill catalog was not expanded.
    - F5 has no salary filter on recommendations, because no salary data exists.
- **Not verified:**
  - The RLS assertion suite: no isolated PGlite/Auth-shim helper was present this session.
  - Real Supabase mutation journeys and live login.
  - Browsers other than Chromium, and Japanese IME input.
  - The deployed commit (ISSUE-011).
  - Native-speaker review of the Japanese wording.
- **Changed files:** `docs/DEVELOPMENT_LOG.md` only (local, uncommitted). The audit scripts, screenshots and fact files are in the session scratchpad, outside the repository.
- **Decisions needed:** DEC-009 (revision scope) and DEC-010 (HR contact method).
- **Suggested spreadsheet notes:** The interview 2 revision items are not yet reflected in code. The baseline features of Tasks 05–08 and 12–14 still pass automated tests in sandbox mode. Tasks 16 and 17 still lack hosted mutation-journey and multi-device verification. No completion percentage is claimed.

### 2026-12-22 - Tasks 04–08, 10, 12–14, 16: interview 2 revision, Phase 1 (frontend only)
- **Request:** The user asked to fix every audit finding to a Japanese-enterprise standard, checked strictly against the interview 2 "MVP修正方針" (decision recorded under DEC-009). The user also pasted the project's environment values. Only the public Supabase URL and publishable key are relevant, and they were not written to any file. The Vercel token was not used or stored.
- **Implementation (no schema change):**
  - New modules:
    - `src/lib/dateFormat.ts`: zone-labelled timestamps, and Japan plus Vietnam time for appointments.
    - `src/lib/media.ts`: video embeds.
    - `src/features/students/roles.ts`: the role list.
    - `src/components/PortfolioNav.tsx`: profile, projects and portfolio tabs.
  - New UI components in `src/components/ui.tsx`: `ScheduleDateTime`, `VideoEmbed`, `ExpandableText` and `Disclosure`.
  - The changes per policy item are listed under ISSUE-031 to ISSUE-035.
  - The company task form now offers only students with an active application or an accepted scout.
  - Company size is a select.
  - Hard and soft skill groups are shared helpers in `src/features/skills/catalog.ts`. The new categories `mobile` and `general` are display-only until the migration adds skills.
  - Matching: the score formula is unchanged. The desired-role signal (informational, no score) recognises role keys through aliases.
- **Changed files:**
  - `index.html`, `src/theme.css`
  - Components: `src/components/{Layout,PortfolioNav,ui}.tsx`
  - Features: `src/features/{matching/engine,skills/catalog,students/roles,students/templates}.ts`
  - Lib: `src/lib/{dateFormat,media,i18n,localSandbox}.ts`
  - Pages: `src/pages/{Applications,Companies,Home,Internships,Messages,Notifications,Portfolio,Profile,Projects}.tsx` and `src/pages/company/{CompanyApplications,CompanyProfile,CompanyTasksAndEvals}.tsx`
  - Tests:
    - new: `src/lib/{dateFormat,media}.test.ts`, `src/features/students/roles.test.ts`;
    - updated for changed copy: `src/App.test.tsx`, `src/features/matching/engine.test.ts`, `tests/browser/{demo-journey,journeys,phase2-flows}.spec.ts`.
- **Tests and verification:**
  - `npx tsc -b` passed.
  - Vitest from `D:\GitHub\its2` passed 167/167 across 14 files. Before the copy updates, 3 App tests failed on the old interview labels. One failure showed that moving the sample presentation date had removed the availability-mismatch scenario; the date was reset to 2027-01-08 rather than changing the test.
  - `npm run build` passed (135 modules).
  - `npm run test:legacy` passed 6/6.
  - The stock Playwright suite against the sandbox bundle (`--workers=1`, desktop and Pixel 7) passed 8/8.
  - Sandbox screenshots and a text scan in both languages: no raw keys, no horizontal overflow, and no Vietnamese text in the Japanese UI after the sample-data fix.
- **Not verified:** the hosted Supabase site, browsers other than Chromium, Japanese IME input with a real IME, and a native-speaker wording review.
- **Git:** Committed and pushed straight to `main` under the owner's standing instruction, without teammate review.
- **Remaining:** Phase 2 (migration) for desired salary, structured salary with filters, the skill filter, more skills, structured company fields, project attachments, task deadlines, criteria and deliverable links, and scout reply templates.

### 2026-12-22 - Tasks 04–09, 12–16: interview 2 revision, Phase 2 (schema migration)
- **Request:** Same as Phase 1: fix every finding to a Japanese-enterprise standard, checked strictly against the MVP修正方針 of the interview 2 summary (DEC-009).
- **Migration** `supabase/migrations/20261222000100_interview2_revision.sql`. It is additive and safe to re-run; apply it before deploying the frontend.
  - Skills:
    - New categories `mobile` and `general`.
    - 27 new skills, 53 in total.
    - The label 自動テスト（E2E）.
  - Student profiles: `student_profiles.desired_salary_min`, `desired_salary_unit` and `desired_salary_currency`.
  - Listings: `internships.salary_type`, `salary_min`, `salary_max` and `salary_currency`.
  - Companies: `products`, `business_content`, `mentor_system`, `contact_method` and `selection_steps`, with length and step checks.
  - Projects: `projects.attachments`, up to five titled http(s) links.
  - Scouts: `scouts.response_message`, up to 1000 characters.
  - Practical tasks: `due_at`, `evaluation_criteria` and `submission_url`. The task triggers reject:
    - a deadline in the past;
    - a submission after the deadline;
    - an empty submission;
    - a change to a field that the other party owns.
  - `supabase/seed.sql` checks the new objects, and section 16 of `supabase/tests/rls_security.sql` tests them.
- **Frontend:** The changes per policy item are in ISSUE-031 to ISSUE-035, and the defects found are in ISSUE-036 to ISSUE-038.
  - `src/lib/domainRules.ts` mirrors the database checks.
  - The pay helpers are in `src/features/internships/salary.ts`, and the URL-synced filter state is in `src/lib/urlState.ts`.
  - The matching formula and the application and scout states are unchanged.
- **Design decisions for review (reversible):**
  - Pay filter 希望給与以上: a listing matches when:
    - its unit and currency equal those of the desired pay;
    - and its upper end, or its amount when it has no upper end, is at least the desired amount.
    - 期間中の総額 listings never match. Desired pay does not change the matching score.
  - Scout replies are stored on the scout, not as chat messages.
  - Applying, or accepting a scout, opens the conversation directly (F4 ②).
  - The main recommendation reason is always visible, and the other details are collapsed (Task 15 ④ with UI ①).
  - Database CHECK constraints are written to reject NULL results. A first draft would have accepted invalid rows, because a CHECK that evaluates to NULL passes in PostgreSQL. This was found while writing the migration, before any commit.
- **Changed files:**
  - Modified: `src/App.test.tsx`; `src/components/{Icon,Layout,MatchBreakdown,ui}.tsx`; `src/features/internships/{filters,filters.test}.ts`; `src/features/matching/engine.test.ts`; `src/features/recommendations/engine.test.ts`; `src/features/skills/catalog.ts`; `src/features/students/completeness.test.ts`; `src/features/types.ts`; `src/lib/{backend,database.types,domainRules,i18n,localSandbox,localSandbox.test,supabaseBackend,supabaseBackend.test}.ts`; `src/pages/{Applications,Companies,Home,Internships,Matching,Messages,Notifications,Portfolio,Profile,Projects,Tasks}.tsx`; `src/pages/company/{CompanyApplications,CompanyCandidates,CompanyInternships,CompanyProfile,CompanyScouts,CompanyTasksAndEvals}.tsx`; `src/state/AppContext.tsx`; `src/theme.css`; `supabase/seed.sql`; `supabase/tests/rls_security.sql`; `tests/browser/{demo-journey,journeys,phase2-flows,student}.spec.ts`; this log.
  - New: `src/features/internships/{salary,salary.test}.ts`, `src/features/skills/catalog.test.ts`, `src/lib/{domainRules.test,urlState}.ts`, `supabase/migrations/20261222000100_interview2_revision.sql`, `tests/browser/search-input.spec.ts`.
  - Tests changed only for changed behaviour or labels; none was removed or weakened.
- **Tests and verification:**
  - On the final code, re-run in full on 2026-12-22 after memory was freed (ISSUE-013). The final code includes the chat status line for F4 ④ and the label 選考状況を更新 (ISSUE-033):
    - `npx tsc -b` passed.
    - The i18n scan found no Japanese literal without Vietnamese; the 4 reported keys are known false positives.
    - Vitest passed 202/202 in 17 files (`--maxWorkers=2`).
    - `npm run build` passed (137 modules).
    - `npm run test:legacy` passed 6/6.
    - Local PostgreSQL 17, a throwaway cluster with an auth shim:
      - all 6 migrations applied in order;
      - a second run of the new migration was idempotent;
      - `seed.sql` passed;
      - `rls_security.sql` printed "ALL RLS SECURITY ASSERTIONS PASSED";
      - skill 121 reads 自動テスト（E2E）, and there are 53 skills.
    - Stock Playwright suite against the sandbox build (`--workers=1`): 10/10 passed on desktop and mobile. `demo-journey.spec.ts` uses the renamed label 選考状況を更新; no assertion was removed.
    - Strict sandbox audit (ja-JP, Asia/Tokyo): 74/74 checks passed, 37 on desktop and 37 on Pixel 7. They cover F1, F2, F4, UI and the practical tasks, including the two new chat checks for F4 ④.
    - 28 page scans (14 per device) found no Vietnamese text in the Japanese UI, no raw keys and no horizontal overflow. Every full-page screenshot was captured without the fallback.
    - The follow-up desktop audit passed: delete and reset dialogs, list separators, parentheses, the 募集管理 pay line and the scout table headers.
  - Earlier in the session, while memory was short, the stock suite passed 9/10 and the audit 49/49. The only failure was a full-page screenshot (ISSUE-013).
- **Hosted check before the migration (read-only, publishable key, 2026-12-22):** the Data API answered `column internships.salary_type does not exist` and `column companies.products does not exist`, so the migration was not applied. Skill 121 still read 自動テスト (E2E), and skill 126 was still in `testing`. This matches the state after `20261213000100_phase2_spec_fields.sql`, the migration that the new one is written to follow.
- **Rehearsal on local PostgreSQL 17:**
  - Started from the first five migrations, which give 26 skills, the hosted state.
  - Ran the new migration in one transaction (`psql --single-transaction`), then `seed.sql`, then a second single-transaction run.
  - All passed, with 53 skills and the 17 new columns.
- **Hosted migration (2026-12-22, at the owner's request):**
  - The coding agent applied it through the Supabase Management API SQL endpoint, which is the endpoint the SQL Editor uses.
  - The owner supplied a personal access token for this task and is to revoke it afterwards. The token is not recorded anywhere.
  - Preflight (read-only):
    - PostgreSQL 17.12, 26 skills, none of the 17 new columns;
    - 6 companies, 8 listings, 9 projects, 5 scouts, 1 practical task and 8 student profiles;
    - no CLI migration history table: earlier migrations were applied as SQL, so this one is not recorded there either.
  - The migration ran as one transaction (`begin; … commit;`). Then `seed.sql` passed, and a schema reload was sent to the Data API.
  - Afterwards:
    - 53 skills and all 17 new columns;
    - skill 121 reads 自動テスト（E2E）, and skill 126 is in `general`;
    - every table's row count is unchanged.
  - Read as the `authenticated` role, with an existing student as the JWT subject (read-only; counts only):
    - 8 listings and 6 companies are visible, all with the new defaults (pay 未公開, empty company fields);
    - 18 skills are in the new groups.
  - Signed-out (anon) reads of listings and companies are denied with `42501`, as designed. Before the migration they failed on the missing column.
  - All 209 columns of the 21 tables declared in `src/lib/database.types.ts` exist on the hosted database.
- **Deployment:**
  - `3832c14` was pushed to `origin/main` after the hosted migration: fast-forward `a157b5f..3832c14`, no force push.
  - Vercel served the new bundle `/assets/index-Ch2Tkagi.js` about 20 seconds after the first check. The bundle contains the chat status code and the label 選考状況を更新.
  - `https://its2-omega.vercel.app/login` returned HTTP 200 and showed the Japanese login form. There was no console error, no page error and no failed request.
  - No sign-in was attempted and no account was created.
- **Not verified:** signed-in pages on the hosted site (no test account was used), real IME input on a physical device, browsers other than Chromium, and a native-speaker review.
- **Git:** `3832c14` was pushed straight to `main` at the owner's request, without teammate review. This log update follows as a separate commit.
- **Remaining:**
  - Owner: revoke the personal access token used for the migration.
  - Team: sign in on the hosted site as a student and as a company. Check the Phase 2 screens: pay, company information, chat status, scout reply and tasks.
  - Hosted companies and listings show 未公開 for the new fields until the company accounts fill them in.
  - Outside the policy: the project editor, the company task form and the application message keep no draft across a reload. Their input is kept when a save fails.
  - Policy items that are not code:
    - F1 ⑥: CV/GitHub import, to be considered after checking demand and feasibility;
    - 実践課題 ④: confirm the need with companies and students, and run a small usage test.
  - Decisions still open: DEC-001 to DEC-008 and DEC-010.
