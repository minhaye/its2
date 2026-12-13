# ERD — YIS MVP Phase 2 (Task 02 ①)

Entity-relationship diagram of the Supabase/PostgreSQL schema, drawn from
`supabase/migrations/` (all five files, in order). The SQL is the source of truth; update this
file in the same pull request as any migration that adds or removes a table, key or relation.

- 21 tables in `public`, plus `auth.users` owned by Supabase Auth.
- Ownership comes from Auth UUIDs (`profiles.id = auth.users.id`); Row Level Security decides
  who may read or write each row (`20261209000200_phase2_rls_and_grants.sql`, later hardening).
- The frontend mirror of these tables is `src/lib/database.types.ts`.

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "provisions (on_auth_user_created)"
  PROFILES ||--o| STUDENT_PROFILES : "role = student"
  PROFILES ||--o{ COMPANY_MEMBERS : "role = company"
  COMPANIES ||--|{ COMPANY_MEMBERS : "owner / member"
  COMPANIES ||--o| COMPANY_CONTACTS : "private contact"

  STUDENT_PROFILES ||--o{ STUDENT_SKILLS : "declares"
  SKILLS ||--o{ STUDENT_SKILLS : ""
  STUDENT_PROFILES ||--o{ PROJECTS : "owns"
  PROJECTS ||--o{ PROJECT_SKILLS : "evidences"
  SKILLS ||--o{ PROJECT_SKILLS : ""
  STUDENT_PROFILES ||--o{ ACHIEVEMENTS : "owns"
  ACHIEVEMENTS ||--o{ ACHIEVEMENT_SKILLS : "relates to"
  SKILLS ||--o{ ACHIEVEMENT_SKILLS : ""

  COMPANIES ||--o{ INTERNSHIPS : "posts"
  INTERNSHIPS ||--o{ INTERNSHIP_SKILLS : "requires / prefers"
  SKILLS ||--o{ INTERNSHIP_SKILLS : ""
  STUDENT_PROFILES ||--o{ SAVED_INTERNSHIPS : "saves"
  INTERNSHIPS ||--o{ SAVED_INTERNSHIPS : ""

  STUDENT_PROFILES ||--o{ APPLICATIONS : "applies"
  INTERNSHIPS ||--o{ APPLICATIONS : "receives"
  COMPANIES ||--o{ APPLICATIONS : "reviews"
  COMPANIES ||--o{ SCOUTS : "sends"
  STUDENT_PROFILES ||--o{ SCOUTS : "receives"
  INTERNSHIPS ||--o{ SCOUTS : "for listing"

  STUDENT_PROFILES ||--o{ CONVERSATIONS : ""
  COMPANIES ||--o{ CONVERSATIONS : ""
  INTERNSHIPS ||--o{ CONVERSATIONS : "one thread per listing"
  APPLICATIONS |o--o{ CONVERSATIONS : "opened by"
  SCOUTS |o--o{ CONVERSATIONS : "opened by (accepted)"
  CONVERSATIONS ||--o{ MESSAGES : "contains"
  PROFILES ||--o{ MESSAGES : "sends"
  PROFILES ||--o{ NOTIFICATIONS : "receives"

  COMPANIES ||--o{ PRACTICAL_TASKS : "assigns"
  STUDENT_PROFILES ||--o{ PRACTICAL_TASKS : "submits"
  INTERNSHIPS ||--o{ PRACTICAL_TASKS : "for listing"
  COMPANIES ||--o{ EVALUATIONS : "writes (internal)"
  STUDENT_PROFILES ||--o{ EVALUATIONS : "about"
  INTERNSHIPS ||--o{ EVALUATIONS : "for listing"

  PROFILES {
    uuid id PK "= auth.users.id"
    text role "student | company"
    text display_name
    text preferred_language "ja | vi"
  }
  STUDENT_PROFILES {
    uuid user_id PK, FK
    text full_name
    text university
    text major
    text career_goal
    text_array preferred_locations
    text_array preferred_work_modes
    text portfolio_visibility "private | companies | public"
  }
  SKILLS {
    uuid id PK
    text slug UK "shared catalog (26 seeded)"
  }
  STUDENT_SKILLS {
    uuid student_id FK "unique (student_id, skill_id)"
    uuid skill_id FK
    smallint self_level "1-5"
  }
  PROJECTS {
    uuid id PK
    uuid student_id FK
    text personal_contribution "evidence rule, Task 06 ④"
    text impact_or_outcome "evidence rule, Task 06 ④"
    text technologies "free text, Task 06 ②"
  }
  PROJECT_SKILLS {
    uuid project_id PK, FK
    uuid skill_id PK, FK
  }
  ACHIEVEMENTS {
    uuid id PK
    uuid student_id FK
    text category
  }
  ACHIEVEMENT_SKILLS {
    uuid achievement_id PK, FK
    uuid skill_id PK, FK
  }
  COMPANIES {
    uuid id PK
    text name
    text industry
    text location
    text address "Task 07 ①"
    text logo_url
  }
  COMPANY_CONTACTS {
    uuid company_id PK, FK
    text contact_person "students see it after interview/accepted or accepted scout"
    text contact_email
  }
  COMPANY_MEMBERS {
    uuid company_id PK, FK
    uuid user_id PK, FK
    text member_role "owner | member"
  }
  INTERNSHIPS {
    uuid id PK
    uuid company_id FK
    text status "draft | published | closed"
    date application_deadline
    text work_mode "online | offline | hybrid"
    timestamptz presentation_date
  }
  INTERNSHIP_SKILLS {
    uuid internship_id PK, FK
    uuid skill_id PK, FK
    text importance "required (weight 2) | preferred (weight 1)"
    smallint min_level
  }
  SAVED_INTERNSHIPS {
    uuid student_id PK, FK
    uuid internship_id PK, FK
  }
  APPLICATIONS {
    uuid id PK
    uuid student_id FK "unique (student_id, internship_id)"
    uuid internship_id FK
    uuid company_id FK
    text status "submitted | reviewing | interview | accepted | rejected | withdrawn"
    timestamptz interview_at
  }
  SCOUTS {
    uuid id PK
    uuid company_id FK
    uuid student_id FK "one pending/accepted per listing"
    uuid internship_id FK
    text selection_reason "required for new scouts"
    text status "pending | accepted | declined"
  }
  CONVERSATIONS {
    uuid id PK
    uuid student_id FK "unique (student, company, listing)"
    uuid company_id FK
    uuid internship_id FK
    uuid application_id FK "nullable"
    uuid scout_id FK "nullable"
  }
  MESSAGES {
    uuid id PK
    uuid conversation_id FK
    uuid sender_user_id FK
    text sender_role "student | company"
  }
  NOTIFICATIONS {
    uuid id PK
    uuid recipient_user_id FK
    text kind
    text title_key "i18n key"
    boolean is_read
  }
  PRACTICAL_TASKS {
    uuid id PK
    uuid company_id FK
    uuid student_id FK
    uuid internship_id FK
    text status "waiting | submitted"
  }
  EVALUATIONS {
    uuid id PK
    uuid company_id FK "unique (company, student, listing)"
    uuid student_id FK
    uuid internship_id FK
    smallint practical_skill "1-5, with 3 more criteria"
  }
```

## Rules that the diagram cannot show

| Rule | Where it is enforced |
|---|---|
| A student applies to a listing at most once (Task 12 ③). | `applications` unique `(student_id, internship_id)` |
| New applications and scouts only for published listings before the deadline, by the Vietnam (UTC+07) date (Task 07 ⑥). | `validate_application_insert`, `validate_scout_insert` |
| Scouts only for students whose portfolio is visible to companies; one pending or accepted scout per student and listing. | `validate_scout_insert`, `scouts_one_active_per_listing` |
| A conversation exists only after an application or an accepted scout (Tasks 13 ⑥, 14 ①). | `validate_conversation_insert`, `has_messaging_connection` |
| Company contact details are visible to a student only when one of their applications to that company is at `interview` or `accepted`, or they accepted its scout. | RLS `company_contacts_select_authorized` |
| A skill counts as evidenced only through a project with both contribution and outcome (Task 06 ④); achievements do not count. | Frontend matching engine `src/features/matching/engine.ts` (`isProjectEvidence`) |
