-- Synthetic non-PII seed data helper for Supabase staging/demo environments.
-- Note: canonical skills are already seeded by 20261209000100_phase2_schema.sql.
-- For end-to-end multi-user testing in Supabase, create Auth users via Supabase Dashboard or Auth API
-- using synthetic demo emails (e.g. student.a@example.test, student.b@example.test,
-- company.a@example.test, company.b@example.test) with user metadata
-- {"role": "student" | "company", "display_name": "...", "company_name": "..."} so the
-- on_auth_user_created trigger provisions profiles/companies, or sign up directly through
-- the /login registration screen. Never put real personal data in seed or test fixtures.

-- Staging seed check: canonical skills are present and every migration in supabase/migrations/
-- left its marker objects. This is a quick install check; supabase/tests/rls_security.sql is the
-- actual permission test.
do $$
declare
  v_count integer;
begin
  select count(*) into v_count from public.skills;
  if v_count < 20 then
    raise exception 'Expected canonical skills to be seeded before running seed.sql';
  end if;

  -- 20261209000200: Row Level Security must be enabled on every table in public.
  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  ) then
    raise exception 'Expected migration 20261209000200_phase2_rls_and_grants.sql to be applied (a public table has Row Level Security disabled)';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'projects' and column_name = 'gallery_urls'
  ) then
    raise exception 'Expected migration 20261212000100_phase2_hardening.sql to be applied (projects.gallery_urls missing)';
  end if;

  -- MVP_SPEC alignment: avatar (Task 05 ②), logo (Task 07 ①), conversation listing (Task 14 ②).
  if (
    select count(*) from information_schema.columns
    where table_schema = 'public'
      and ((table_name = 'student_profiles' and column_name = 'avatar_url')
        or (table_name = 'companies' and column_name = 'logo_url')
        or (table_name = 'conversations' and column_name = 'internship_id'))
  ) <> 3 then
    raise exception 'Expected hardening columns student_profiles.avatar_url, companies.logo_url, conversations.internship_id';
  end if;

  -- 20261212000200: party checks (ISSUE-004) and Vietnam-date deadlines (ISSUE-005).
  if to_regprocedure('public.guard_company_party_write()') is null
     or to_regprocedure('public.guard_conversation_party_insert()') is null
     or not exists (
       select 1 from pg_trigger
       where tgname = 'trg_00_scouts_party_check' and tgrelid = 'public.scouts'::regclass
     ) then
    raise exception 'Expected migration 20261212000200_phase2_party_checks_local_date.sql to be applied';
  end if;

  -- 20261213000100: company address (Task 07 ①), project technologies (Task 06 ②), scout reason (Task 13 ②).
  if (
    select count(*) from information_schema.columns
    where table_schema = 'public'
      and ((table_name = 'companies' and column_name = 'address')
        or (table_name = 'projects' and column_name = 'technologies'))
  ) <> 2 or to_regprocedure('public.require_scout_selection_reason()') is null then
    raise exception 'Expected migration 20261213000100_phase2_spec_fields.sql to be applied';
  end if;

  -- 20261222000100: interview 2 revision (salary, company fields, attachments, scout reply, task fields).
  if (
    select count(*) from information_schema.columns
    where table_schema = 'public'
      and ((table_name = 'internships' and column_name = 'salary_type')
        or (table_name = 'student_profiles' and column_name = 'desired_salary_min')
        or (table_name = 'companies' and column_name = 'selection_steps')
        or (table_name = 'projects' and column_name = 'attachments')
        or (table_name = 'scouts' and column_name = 'response_message')
        or (table_name = 'practical_tasks' and column_name = 'due_at'))
  ) <> 6 or to_regprocedure('public.is_valid_project_attachments(jsonb)') is null then
    raise exception 'Expected migration 20261222000100_interview2_revision.sql to be applied';
  end if;

  if to_regprocedure('public.mark_conversation_read(uuid)') is null
     or to_regprocedure('public.replace_student_skills(jsonb)') is null
     or to_regprocedure('public.replace_internship_skills(uuid,jsonb)') is null
     or to_regprocedure('public.replace_project_skills(uuid,uuid[])') is null
     or to_regprocedure('public.replace_achievement_skills(uuid,uuid[])') is null then
    raise exception 'Expected hardening RPCs to exist (mark_conversation_read / replace_*_skills)';
  end if;
end $$;
