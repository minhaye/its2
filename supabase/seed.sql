-- Synthetic non-PII seed data helper for Supabase staging/demo environments.
-- Note: canonical skills are already seeded by 20261209000100_phase2_schema.sql.
-- For end-to-end multi-user testing in Supabase, create Auth users via Supabase Dashboard or Auth API
-- using synthetic demo emails (e.g. student.a@example.test, student.b@example.test,
-- company.a@example.test, company.b@example.test) with user metadata
-- {"role": "student" | "company", "display_name": "...", "company_name": "..."} so the
-- on_auth_user_created trigger provisions profiles/companies, or sign up directly through
-- the /login registration screen. Never put real personal data in seed or test fixtures.

-- Staging seed check: canonical skills are present and the hardening migration is applied.
do $$
declare
  v_count integer;
begin
  select count(*) into v_count from public.skills;
  if v_count < 20 then
    raise exception 'Expected canonical skills to be seeded before running seed.sql';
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

  if to_regprocedure('public.mark_conversation_read(uuid)') is null
     or to_regprocedure('public.replace_student_skills(jsonb)') is null
     or to_regprocedure('public.replace_internship_skills(uuid,jsonb)') is null
     or to_regprocedure('public.replace_project_skills(uuid,uuid[])') is null
     or to_regprocedure('public.replace_achievement_skills(uuid,uuid[])') is null then
    raise exception 'Expected hardening RPCs to exist (mark_conversation_read / replace_*_skills)';
  end if;
end $$;
