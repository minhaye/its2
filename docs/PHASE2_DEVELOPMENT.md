# Phase 2 development contracts

## 1. Status and architecture conventions

Task 01 establishes development conventions, **not** schema or business features.
The target stack is React/TypeScript/Vite/React Router + existing CSS, Supabase
Data API/PostgreSQL/Auth/RLS, optional Storage, existing tests and Vercel SPA.
No SDK/client, SQL, Auth flow, algorithm, or new route is implemented here.

Use the conventions below for integration; proposed domain rules in section 4
still require approval by the named owners before code/schema locks them in.

## 2. Ownership and incremental organization

Assign one teammate per boundary; names are not assigned by this document.

| Planned boundary | Accountable owner / responsibility |
|---|---|
| `src/features/auth/` | Auth: sessions, role lookup, guards, onboarding |
| `src/features/students/` | Students: profile services/forms and visibility |
| `src/features/portfolios/` | Portfolios: projects, achievements, skill evidence |
| `src/features/companies/` | Companies: profiles, membership-aware UI |
| `src/features/internships/` | Internships: publish/manage listings, search/filter |
| `src/features/matching/` | Matching: one pure scorer, explanation contract/tests |
| `src/features/applications/` | Applications: apply/withdraw/company pipeline |
| `src/features/scouting/` | Scouting: sender workflow and recipient responses |
| `src/features/recommendations/` | Recommendations: aggregate shared matches by company |
| `src/components/`, `src/pages/` | UI integrator: shared primitives/layout; existing pages remain |
| `src/lib/`, `src/state/`, `src/test/` | Foundation integrator: shared adapters/UI state/test helpers |
| `supabase/migrations/`, `supabase/tests/` | Database/security owner: schema, grants, RLS, negative tests |

Create directories/files only when needed. Keep feature types, async services,
hooks, components and colocated unit tests together; do not invent a generic
repository/service framework. Existing `tests/browser/` remains the E2E home.

Shared-file owners coordinate changes to `src/App.tsx`, `main.tsx`, `types.ts`,
`components/Layout.tsx`, `components/ui.tsx`, `styles.css`, `lib/routes.ts`,
`lib/i18n.ts`, `state/AppContext.tsx`, package/lock/config files.
The feature owner proposes route/path/parameter additions in its PR; the route
integrator approves them and preserves student URL/hash compatibility.
New company routes must be explicit paths, not retired `#E..` codes.

## 3. Reuse map verified against current source

| Existing modules | Reuse now / later transition |
|---|---|
| `main.tsx`, `App.tsx`, `components/Layout.tsx` | Keep entry/routing/layout; add real session bootstrap and role-aware navigation later |
| `components/ui.tsx` | Reuse headings, fields, tags, dates, statuses and HTTP(S)-only external links; extend accessibly |
| `pages/Profile.tsx`, `Projects.tsx`, `Portfolio.tsx` | Reuse forms/read views and draft behavior; replace sync mutations with authorized async feature services |
| `pages/Notifications.tsx`, `Tasks.tsx` | Reuse student invitation/detail/task views; split by feature only as implementation grows |
| `pages/Login.tsx` | Reuse form/layout, replace mock auth/registration; Gmail-only rule is not an approved requirement |
| `state/AppContext.tsx` | Retain language/notices initially; gradually remove identity and whole-database persistence responsibilities |
| `lib/storage.ts`, `types.ts` | Demo compatibility only; local IDs and aggregate Database are not production identity/schema |
| `lib/i18n.ts`, `lib/routes.ts` | Preserve switching/fallback and old student links; add stable locale keys incrementally |
| `styles.css`, generated legacy CSS | Retain visual foundation; coordinate/namespace additions to avoid collisions |
| `migration/original.html`, extraction script | Preserve active seed/dictionary/CSS input; not database migrations |
| `src/App.test.tsx`, archive tests, browser suite | Preserve regression coverage; later make student-only assertions role-specific |

The historical `fbf0b41:index.html` may inform company UX after inspection with
`git show`; it was not executed/verified in this task and must not replace React.
Generated files are ignored extraction outputs, never hand-edited.

## 4. Domain proposals — require feature-owner approval

These are negotiation defaults, not implemented types/tables or final product rules.

| Contract | Proposal | Approval needed |
|---|---|---|
| Student/company identity | One Supabase Auth user UUID per login; student profile maps to that UUID. Company is a separate UUID entity, not a shared login | Auth + database: dual-role accounts, provisioning and email/recovery policy |
| UUID ownership | Entity UUIDs; student-owned rows reference Auth UUID; company-owned rows reference company UUID. Never promote `s1`/`c1` or client-selected actor IDs | Database + all feature owners: exact fields/relations |
| Company membership | Membership links user UUID to company UUID. Minimal owner/member roles; only controlled provisioning can grant membership, no self-escalation | Companies + Auth: invite process, editor/admin capabilities, multi-company access |
| Skills | Stable, opaque UUID skill IDs; Japanese/Vietnamese labels and curated aliases. Compare IDs, never translated/free-text labels | Portfolio + internships + matching: initial taxonomy, proficiency/evidence model |
| Student profile/portfolio | Separate private account/contact fields from publishable projection; projects and structured achievements reference student owner; skills reference canonical IDs | Students + portfolios + database: visibility/consent, required fields, deletion/archiving |
| Internship listing | Company UUID, title/description, canonical required/preferred skills, explicit work mode/location, publication state/deadline | Internships + database: fields, eligible/public states and closed-listing behavior |
| Applications | Student/listing references immutable; one application per pair initially; statuses below | Applications + database: resubmission, terminal states, retention |
| Scouts | Sender company, recipient student, optional listing from same company; statuses below | Scouting + database: deduplication, expiry/retraction and permitted audience |

Database rows use snake_case, frontend domain/form models camelCase; map explicitly
at feature service boundaries. Keep generated DB row types separate from view/form
types (`src/lib/database.types.ts` later). Use UTC timestamps and localize display.
The existing Job `mode/showDate/showLocation` concern project presentation; do not
silently reinterpret them as internship work arrangements.

### Proposed status transitions (not enforced by Task 01)

- Applications: student creates `submitted`; company may move
  `submitted -> reviewing -> accepted | rejected`, or reject directly from submitted;
  student may withdraw `submitted | reviewing -> withdrawn`.
  Accepted/rejected/withdrawn are terminal by default.
- Scouts: company creates `pending`; recipient alone moves
  `pending -> accepted | declined`; terminal by default.
- State changes must validate current state and actor atomically on the server;
  no owner/reference reassignment through an update. Decide conflict behavior.
- The demo currently allows invitation re-replies; preserve it until the approved
  replacement is implemented. Do not silently impose this proposal on demo behavior.

### Proposed matching/recommendation read model

Agree before implementation: `studentId`, `listingId`, `companyId`,
`algorithmVersion`, `score` (0–100 or null for insufficient data),
`matchedSkillIds`, `missingSkillIds`, `reasons` (stable codes + parameters),
`unmetConditions` (condition codes, not localized prose), and eligibility
`eligible | ineligible | insufficient_data`. Whether missing skills are a hard
condition versus a learning opportunity needs owner approval.

Matching owner approves weights, eligibility gates, unknown-data semantics and
deterministic tie-breaks; never report missing requirements as a perfect match.
Recommendations reuse this scorer against authorized published listings, returning
company ID, score, reasons and suggested listing IDs. Recommendations owner must
approve max/mean/top-N aggregation and sparse-profile fallback. Do not duplicate
scoring or hardcode companies, and do not promise hiring suitability.

## 5. Shared integration and security conventions

- Future single client: `src/lib/supabase.ts`; install SDK/configure only in the
  authorized integration task. Never read or overwrite existing environment secrets.
- Feature service operations are async. Proposed interface notation:
  `getProfile(id): Promise<StudentProfile | null>`,
  `listInternships(filters, page): Promise<{items, nextCursor}>`,
  `saveProject(input): Promise<Project>`.
  Exact DTOs/pagination are agreed by feature owners, not implemented here.
- Resolve values on success; normalize failures at the boundary into stable
  `unauthenticated`, `forbidden`, `validation`, `not_found`, `conflict`, `network`,
  `unknown` codes with optional field errors. UI translates codes, never displays
  raw SQL/SDK diagnostics or sensitive record information. Do not mix success
  booleans with rejected Promises in new services.
- Distinguish loading, successful-empty, not-found, and failure. Disable duplicate
  submits; announce feedback; preserve drafts on recoverable errors; show retry.
  Re-query/invalidate affected reads after mutation; handle stale requests/unmounts.
  No server-cache framework is required for Task 01.
- UI guards are convenience, not authorization. Enforce UUID ownership, membership,
  RLS/grants, immutable references, allowed fields and transitions at the database.
  Test both row access and column/mutation restrictions directly, not just buttons.
- Public browser publishable key is not a security boundary. No service-role/secret
  key in Vite, storage, logs, fixtures, or commits. Keep private contact/evaluation
  data out of public projections; default-deny until visibility is approved.
- No automatic import of browser demo state into Auth accounts. Synthetic test
  fixtures only. Demo reset must never become a shared-database wipe.
- Preserve current `ja | vi` preference and `<html lang>` behavior. New locale keys
  should be feature-namespaced (e.g. `applications.status.submitted`), with matching
  Japanese/Vietnamese entries; introduce resources gradually behind `lib/i18n.ts`.
  Preserve existing phrase fallback/drafts. Translate UI/reason codes, not names,
  URLs or user-authored content; localize dates/numbers. Check both locales per PR.

### Migration coordination

Future SQL files: `supabase/migrations/YYYYMMDDHHMMSS_short_snake_case.sql` (UTC).
Database owner allocates unique timestamps/order and reviews grants/RLS alongside
schema. Never edit an applied/shared migration; use a corrective migration.
Coordinate schema contract changes before feature PRs, regenerate DB types after
approved changes, and place authorization/integrity checks in `supabase/tests/`.
Do not run migrations against production without separate approval.

## 6. Lightweight Git workflow and collaborator access

`main` is stable integration. Branch per feature/fix using `feat/`, `fix/`,
`chore/`, `test/`. Use small PRs with basic teammate review before merging, passing
local build/relevant tests, and preferably squash merge. No feature pushes to main.
Coordinate shared schema/routes/types/locales/components/dependencies before edits.

The owner has approved this simplified policy: no mandatory branch protection,
rulesets, automated CI workflows or complex approval policies at this stage.
Record local test results in the PR; do not add enforcement infrastructure by default.
This decision does not weaken future application authentication, database
authorization, Supabase RLS or security testing requirements.

The existing repository remains `https://github.com/minhaye/its2`. Remote settings
and deployment integrations are not established by local Git refs. Earlier
read-only GitHub API checks returned HTTP 404; no remote settings were changed.

Owner manually manages access (UI names may vary):

1. Sign into the intended owner account; open `https://github.com/minhaye/its2`.
   **Settings -> Collaborators** (or **Collaborators and teams / Manage access**) ->
   **Add people**; invite exact teammate usernames. If role selection is available,
   grant Write for developers, not Admin. Teammates must accept invitations.
2. Check accepted/pending invitations and assigned roles on the same page.
   Each teammate signs in, opens the repo and a PR, and verifies clone access with
   `git ls-remote https://github.com/minhaye/its2.git HEAD` using their own credentials.
   A successful read alone does not prove Write permission; owner confirms the role
   (or collaborator checks repository API `permissions.push` under their own login).
   Do not share passwords/tokens; configure personal HTTPS credentials or SSH.
3. Review feature PRs and merge manually into main after basic review and successful
   local checks. Prefer squash merge if available; no merge-policy setting changes
   are required. Keep branches synchronized and resolve conflicts together.

Task 01 finalization authorizes committing the five foundation files and pushing
`chore/phase2-foundation`, not merging main or changing remote GitHub settings.
Pushing may trigger an existing hosting integration; no deployment command is
authorized and deployment status must not be inferred from a successful push.

## 7. Handoff gates

Owner assigns module/shared-file owners and approves section 4 decisions.
Database owner designs reviewed UUID relations, immutable ownership, constraints,
grants/RLS and negative tests using isolated synthetic student A/B and company A/B.
Auth owner coordinates provisioning/membership, session bootstrap, login/logout,
recovery, email policy and approved redirect URLs with that schema; remove mock
identity only through tested incremental integration. Keep demo data isolated.

Owner separately authorizes Supabase project/region/plan, credentials ownership,
email settings, and Vercel preview/production configuration. Verify clean `npm ci`
on teammates' machines; CI is optional future work, not a Task 01 gate.
First integration acceptance: an owner saves a
project, an authorized different account reads it, and an unrelated student cannot
edit it through either UI or direct API. Task 01 does not claim this gate passes.
