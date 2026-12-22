-- PostgreSQL / Supabase RLS & domain-integrity verification suite (Phase 2 + hardening).
--
-- Runs entirely inside one transaction that ends with ROLLBACK, so it leaves no data behind.
-- Run it against a dev/test database that already has every migration in supabase/migrations applied:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_security.sql
-- or paste it into the Supabase SQL Editor (it needs the postgres role to create auth.users fixtures).
--
-- Fixtures are created the same way real sign-ups are: by inserting auth.users rows with
-- raw_user_meta_data, which fires on_auth_user_created and provisions profiles,
-- student_profiles, companies, company_contacts and owner company_members rows.
-- Also covers the MVP_SPEC alignment: expired-listing scouts, one conversation per listing
-- opened only by an application or an ACCEPTED scout, the message gate, notification
-- targets (link_path / params ids) and avatar / logo URL checks.
-- 20261213000100: company address / project technologies limits and the scout selection reason.
-- 20261222000100: listing pay, desired pay, company information, project attachments, the scout
-- reply text, and the task deadline / evaluation criteria / deliverable link.
-- Every assertion raises 'FAIL: ...' on failure; success ends with the notice
-- 'ALL RLS SECURITY ASSERTIONS PASSED'.

begin;

-- ---------------------------------------------------------------------------
-- Assertion helpers (temporary: dropped automatically by the rollback / session end)
-- ---------------------------------------------------------------------------

-- Runs p_sql as the current role and requires it to fail. p_like (optional) must match
-- SQLERRM; p_state (optional) must equal SQLSTATE.
create or replace function pg_temp.expect_fail(p_label text, p_sql text, p_like text default null, p_state text default null)
returns void
language plpgsql
as $$
begin
  begin
    execute p_sql;
  exception when others then
    if p_state is not null and sqlstate <> p_state then
      raise exception 'FAIL: % (expected SQLSTATE %, got %: %)', p_label, p_state, sqlstate, sqlerrm;
    end if;
    if p_like is not null and sqlerrm not like p_like then
      raise exception 'FAIL: % (expected error like %, got %: %)', p_label, p_like, sqlstate, sqlerrm;
    end if;
    return;
  end;
  raise exception 'FAIL: % (statement unexpectedly succeeded)', p_label;
end;
$$;

-- Runs a DML statement and requires it to affect exactly p_expected rows.
create or replace function pg_temp.expect_rows(p_label text, p_sql text, p_expected integer)
returns void
language plpgsql
as $$
declare
  v_count integer;
begin
  execute p_sql;
  get diagnostics v_count = row_count;
  if v_count <> p_expected then
    raise exception 'FAIL: % (expected % affected rows, got %)', p_label, p_expected, v_count;
  end if;
end;
$$;

-- Runs a "select count(*) ..." query and requires the result to equal p_expected.
create or replace function pg_temp.expect_count(p_label text, p_sql text, p_expected integer)
returns void
language plpgsql
as $$
declare
  v_count integer;
begin
  execute p_sql into v_count;
  if v_count is distinct from p_expected then
    raise exception 'FAIL: % (expected count %, got %)', p_label, p_expected, v_count;
  end if;
end;
$$;

-- Switches the simulated JWT subject (auth.uid()) for the rest of the transaction.
create or replace function pg_temp.act_as(p_user uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  perform set_config('request.jwt.claim.role', case when p_user is null then 'anon' else 'authenticated' end, true);
end;
$$;

do $$
declare
  v_student_a uuid := '11111111-1111-4111-8111-111111111111';
  v_student_b uuid := '22222222-2222-4222-8222-222222222222';
  v_company_user_a uuid := '33333333-3333-4333-8333-333333333333';
  v_company_user_b uuid := '44444444-4444-4444-8444-444444444444';
  v_company_user_a2 uuid := '55555555-5555-4555-8555-555555555555';
  v_company_a uuid;
  v_company_b uuid;
  v_company_a2_own uuid;
  v_project_a uuid := 'a0000000-0000-4000-8000-000000000001';
  v_achievement_a uuid := 'a0000000-0000-4000-8000-000000000002';
  v_int_a1 uuid := 'b0000000-0000-4000-8000-000000000001';       -- published, future deadline (A applies)
  v_int_a2 uuid := 'b0000000-0000-4000-8000-000000000002';       -- published, no deadline (scout target)
  v_int_a_expired uuid := 'b0000000-0000-4000-8000-000000000003'; -- published, deadline yesterday
  v_int_a_draft uuid := 'b0000000-0000-4000-8000-000000000004';   -- draft
  v_int_a_spare uuid := 'b0000000-0000-4000-8000-000000000005';   -- published, no history (deletable)
  v_int_b1 uuid := 'b0000000-0000-4000-8000-000000000006';        -- company B published
  v_int_b_draft uuid := 'b0000000-0000-4000-8000-000000000007';   -- company B draft
  v_application_id uuid := 'c0000000-0000-4000-8000-000000000001';
  v_scout_id uuid := 'c0000000-0000-4000-8000-000000000002';
  v_scout_reply uuid := 'c0000000-0000-4000-8000-000000000003';
  v_task_due uuid := 'c0000000-0000-4000-8000-000000000004';
  v_task_closed uuid := 'c0000000-0000-4000-8000-000000000005';
  v_skill_html uuid := '00000000-0000-4000-8000-000000000101';
  v_skill_css uuid := '00000000-0000-4000-8000-000000000102';
  v_skill_react uuid := '00000000-0000-4000-8000-000000000105';
  v_conv_id uuid;
  v_scout_conv_id uuid;
  v_msg_a1 uuid;
  v_msg_a2 uuid;
  v_msg_student uuid;
  v_count integer;
  v_text text;
  v_ts timestamptz;
  v_json jsonb;
begin
  -- =========================================================================
  -- FIXTURES (as postgres; RLS bypassed)
  -- =========================================================================
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (v_student_a, 'student.a@example.test', 'authenticated', 'authenticated',
      jsonb_build_object('role', 'student', 'display_name', 'Student A')),
    (v_student_b, 'student.b@example.test', 'authenticated', 'authenticated',
      jsonb_build_object('role', 'student', 'display_name', 'Student B')),
    (v_company_user_a, 'company.a@example.test', 'authenticated', 'authenticated',
      jsonb_build_object('role', 'company', 'display_name', 'Recruiter A', 'company_name', 'Company A')),
    (v_company_user_b, 'company.b@example.test', 'authenticated', 'authenticated',
      jsonb_build_object('role', 'company', 'display_name', 'Recruiter B', 'company_name', 'Company B')),
    (v_company_user_a2, 'company.a2@example.test', 'authenticated', 'authenticated',
      jsonb_build_object('role', 'company', 'display_name', 'Recruiter A2', 'company_name', 'Company A2 Placeholder'));

  -- #69/#109: the signup trigger must have provisioned the requested roles.
  select count(*) into v_count from public.profiles
   where (id in (v_student_a, v_student_b) and role = 'student')
      or (id in (v_company_user_a, v_company_user_b, v_company_user_a2) and role = 'company');
  if v_count <> 5 then raise exception 'FAIL: signup trigger did not provision roles from metadata (% of 5)', v_count; end if;

  select count(*) into v_count from public.student_profiles
   where user_id in (v_company_user_a, v_company_user_b, v_company_user_a2);
  if v_count <> 0 then raise exception 'FAIL: company users received student_profiles rows'; end if;

  select company_id into v_company_a from public.company_members where user_id = v_company_user_a and member_role = 'owner';
  select company_id into v_company_b from public.company_members where user_id = v_company_user_b and member_role = 'owner';
  select company_id into v_company_a2_own from public.company_members where user_id = v_company_user_a2 and member_role = 'owner';
  if v_company_a is null or v_company_b is null or v_company_a2_own is null then
    raise exception 'FAIL: signup trigger did not create owner company memberships';
  end if;
  select name into v_text from public.companies where id = v_company_a;
  if v_text <> 'Company A' then raise exception 'FAIL: company name from metadata not applied (%)', v_text; end if;

  -- A second recruiter joins Company A (memberships are managed by admins, not clients).
  insert into public.company_members (company_id, user_id, member_role) values (v_company_a, v_company_user_a2, 'member');

  update public.student_profiles set portfolio_visibility = 'companies', major = 'CS' where user_id = v_student_a;
  update public.student_profiles set portfolio_visibility = 'private', major = 'IT' where user_id = v_student_b;

  insert into public.projects (id, student_id, title, description, role)
  values (v_project_a, v_student_a, 'Student A Project', 'Description', 'Developer');
  insert into public.achievements (id, student_id, title) values (v_achievement_a, v_student_a, 'Student A Award');

  insert into public.internships (id, company_id, title, description, status, application_deadline) values
    (v_int_a1, v_company_a, 'Frontend Intern A', 'Build React UI', 'published', current_date + 30),
    (v_int_a2, v_company_a, 'Backend Intern A', 'Build APIs', 'published', null),
    (v_int_a_expired, v_company_a, 'Expired Intern A', 'Too late', 'published', current_date - 1),
    (v_int_a_draft, v_company_a, 'Draft Intern A', 'Not yet', 'draft', null),
    (v_int_a_spare, v_company_a, 'Spare Intern A', 'No history', 'published', null),
    (v_int_b1, v_company_b, 'Data Intern B', 'Analyze data', 'published', null),
    (v_int_b_draft, v_company_b, 'Secret Draft B', 'Internal draft', 'draft', null);
  insert into public.internship_skills (internship_id, skill_id, importance, min_level)
  values (v_int_a1, v_skill_react, 'required', 2);

  execute 'set local role authenticated';

  -- =========================================================================
  -- 1. Role escalation & membership self-insert
  -- =========================================================================
  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_fail('student escalates own role',
    format('update public.profiles set role = %L where id = %L', 'company', v_student_a));
  v_json := public.register_account_profile('company', 'Sneaky', 'ja', 'Fake Co');
  if coalesce((v_json->>'already_exists')::boolean, false) is not true or v_json->>'role' <> 'student' then
    raise exception 'FAIL: register_account_profile switched an existing role (%)', v_json;
  end if;
  perform pg_temp.expect_count('role unchanged after register_account_profile',
    format('select count(*) from public.profiles where id = %L and role = %L', v_student_a, 'student'), 1);
  perform pg_temp.expect_fail('student inserts company membership',
    format('insert into public.company_members (company_id, user_id, member_role) values (%L, %L, %L)', v_company_a, v_student_a, 'owner'),
    null, '42501');
  perform pg_temp.expect_fail('student inserts company',
    'insert into public.companies (name) values (''Fake Co'')', null, '42501');
  perform pg_temp.expect_fail('student inserts profile',
    format('insert into public.profiles (id, role, display_name) values (%L, %L, %L)', gen_random_uuid(), 'company', 'X'),
    null, '42501');

  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_fail('company B joins company A',
    format('insert into public.company_members (company_id, user_id, member_role) values (%L, %L, %L)', v_company_a, v_company_user_b, 'member'),
    null, '42501');
  perform pg_temp.expect_rows('company B edits company A profile',
    format('update public.companies set name = %L where id = %L', 'Hijacked', v_company_a), 0);

  -- =========================================================================
  -- 2. Portfolio privacy (student/student and company/private student)
  -- =========================================================================
  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_count('student A reads private student B',
    format('select count(*) from public.student_profiles where user_id = %L', v_student_b), 0);
  perform pg_temp.expect_count('student A reads draft listing B',
    format('select count(*) from public.internships where id = %L', v_int_b_draft), 0);

  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_count('student B reads companies-only student A',
    format('select count(*) from public.student_profiles where user_id = %L', v_student_a), 0);

  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_count('company B reads private student B',
    format('select count(*) from public.student_profiles where user_id = %L', v_student_b), 0);
  perform pg_temp.expect_count('company B reads companies-visible student A',
    format('select count(*) from public.student_profiles where user_id = %L', v_student_a), 1);
  perform pg_temp.expect_count('company B reads student A project',
    format('select count(*) from public.projects where id = %L', v_project_a), 1);

  -- =========================================================================
  -- 3. Cross-owner portfolio writes
  -- =========================================================================
  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_rows('student B updates project A',
    format('update public.projects set title = %L where id = %L', 'Hijacked', v_project_a), 0);
  perform pg_temp.expect_rows('student B deletes project A',
    format('delete from public.projects where id = %L', v_project_a), 0);
  perform pg_temp.expect_fail('student B adds skill to project A',
    format('insert into public.project_skills (project_id, skill_id) values (%L, %L)', v_project_a, v_skill_html), null, '42501');
  perform pg_temp.expect_rows('student B updates achievement A',
    format('update public.achievements set title = %L where id = %L', 'Hijacked', v_achievement_a), 0);
  perform pg_temp.expect_fail('student B adds skill to achievement A',
    format('insert into public.achievement_skills (achievement_id, skill_id) values (%L, %L)', v_achievement_a, v_skill_html), null, '42501');
  perform pg_temp.expect_fail('student B replaces project A skills',
    format('select public.replace_project_skills(%L, array[%L]::uuid[])', v_project_a, v_skill_html), 'forbidden:%');
  perform pg_temp.expect_fail('student B replaces achievement A skills',
    format('select public.replace_achievement_skills(%L, array[%L]::uuid[])', v_achievement_a, v_skill_html), 'forbidden:%');
  perform pg_temp.expect_fail('student B inserts project for student A',
    format('insert into public.projects (student_id, title, description, role) values (%L, %L, %L, %L)', v_student_a, 'X', 'Y', 'Z'),
    null, '42501');

  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_rows('company A updates student A project',
    format('update public.projects set title = %L where id = %L', 'Hijacked', v_project_a), 0);

  -- =========================================================================
  -- 4. Saved internships (#2)
  -- =========================================================================
  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_fail('student saves a draft listing',
    format('insert into public.saved_internships (student_id, internship_id) values (%L, %L)', v_student_a, v_int_a_draft), null, '42501');
  perform pg_temp.expect_rows('student saves a published listing',
    format('insert into public.saved_internships (student_id, internship_id) values (%L, %L)', v_student_a, v_int_a2), 1);

  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_count('student B reads student A saved rows',
    format('select count(*) from public.saved_internships where student_id = %L', v_student_a), 0);
  perform pg_temp.expect_fail('student B saves on behalf of student A',
    format('insert into public.saved_internships (student_id, internship_id) values (%L, %L)', v_student_a, v_int_b1), null, '42501');
  perform pg_temp.expect_rows('student B deletes student A saved row',
    format('delete from public.saved_internships where student_id = %L', v_student_a), 0);

  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_fail('company inserts saved row',
    format('insert into public.saved_internships (student_id, internship_id) values (%L, %L)', v_student_a, v_int_a1), null, '42501');

  -- =========================================================================
  -- 5. Applications (D2)
  -- =========================================================================
  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_fail('apply after deadline',
    format('insert into public.applications (student_id, internship_id, company_id, cover_message) values (%L, %L, %L, %L)',
      v_student_a, v_int_a_expired, v_company_a, 'Late'), 'validation: deadline_passed%');
  perform pg_temp.expect_fail('apply to draft listing',
    format('insert into public.applications (student_id, internship_id, company_id, cover_message) values (%L, %L, %L, %L)',
      v_student_a, v_int_a_draft, v_company_a, 'Early'), 'validation: not_published%');
  perform pg_temp.expect_fail('apply on behalf of another student',
    format('insert into public.applications (student_id, internship_id, company_id, cover_message) values (%L, %L, %L, %L)',
      v_student_b, v_int_a1, v_company_a, 'Spoof'), null, '42501');

  -- Supplying the wrong company_id is overridden by the trigger.
  insert into public.applications (id, student_id, internship_id, company_id, selected_project_ids, cover_message)
  values (v_application_id, v_student_a, v_int_a1, v_company_b, array[v_project_a], 'Excited to apply');
  perform pg_temp.expect_count('application company forced from listing',
    format('select count(*) from public.applications where id = %L and company_id = %L and status = %L', v_application_id, v_company_a, 'submitted'), 1);
  perform pg_temp.expect_fail('duplicate application to the same listing (Task 12 ③)',
    format('insert into public.applications (student_id, internship_id, company_id, cover_message) values (%L, %L, %L, %L)',
      v_student_a, v_int_a1, v_company_a, 'Again'), null, '23505');

  perform pg_temp.expect_fail('student self-accepts application',
    format('update public.applications set status = %L where id = %L', 'accepted', v_application_id));

  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_rows('student B withdraws student A application',
    format('update public.applications set status = %L where id = %L', 'withdrawn', v_application_id), 0);

  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_rows('company B updates company A application',
    format('update public.applications set status = %L where id = %L', 'rejected', v_application_id), 0);
  perform pg_temp.expect_rows('company B updates company A listing',
    format('update public.internships set title = %L where id = %L', 'Hijacked', v_int_a1), 0);

  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_count('application opens the conversation for its listing (Task 14 ②)',
    format('select count(*) from public.conversations where student_id = %L and company_id = %L and internship_id = %L and application_id = %L',
      v_student_a, v_company_a, v_int_a1, v_application_id), 1);
  perform pg_temp.expect_count('company A notified of application',
    format('select count(*) from public.notifications where recipient_user_id = %L and title_key = %L', v_company_user_a, 'notif.application_received'), 1);
  perform pg_temp.expect_count('application notification links to the application (Task 14 ⑦)',
    format('select count(*) from public.notifications where recipient_user_id = %L and title_key = %L and link_path = %L and params->>%L = %L',
      v_company_user_a, 'notif.application_received', '/company/applications?id=' || v_application_id, 'applicationId', v_application_id), 1);
  perform pg_temp.expect_count('company A sees applicant portfolio',
    format('select count(*) from public.student_profiles where user_id = %L', v_student_a), 1);

  -- =========================================================================
  -- 6. Scouts (D1)
  -- =========================================================================
  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_fail('scout private student',
    format('insert into public.scouts (company_id, student_id, internship_id, message) values (%L, %L, %L, %L)',
      v_company_b, v_student_b, v_int_b1, 'Join us'), 'forbidden:%');
  perform pg_temp.expect_count('no conversation opened by rejected scout',
    format('select count(*) from public.conversations where student_id = %L', v_student_b), 0);
  perform pg_temp.expect_count('private student still hidden after rejected scout',
    format('select count(*) from public.student_profiles where user_id = %L', v_student_b), 0);
  perform pg_temp.expect_fail('unconnected company starts conversation',
    format('insert into public.conversations (student_id, company_id) values (%L, %L)', v_student_b, v_company_b));
  perform pg_temp.expect_fail('scout with another company''s listing',
    format('insert into public.scouts (company_id, student_id, internship_id, message) values (%L, %L, %L, %L)',
      v_company_b, v_student_a, v_int_a2, 'Join us'), 'forbidden:%');
  perform pg_temp.expect_fail('scout as another company',
    format('insert into public.scouts (company_id, student_id, internship_id, message) values (%L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a2, 'Join us'), null, '42501');

  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_fail('scout for expired listing (Task 07 ⑥)',
    format('insert into public.scouts (company_id, student_id, internship_id, message) values (%L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a_expired, 'Join us'), 'forbidden:%');
  perform pg_temp.expect_fail('scout for draft listing',
    format('insert into public.scouts (company_id, student_id, internship_id, message) values (%L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a_draft, 'Join us'), 'forbidden:%');
  perform pg_temp.expect_fail('scout a student who already applied',
    format('insert into public.scouts (company_id, student_id, internship_id, message) values (%L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a1, 'Join us'), 'conflict:%');

  -- Task 13 ② (20261213000100): a scout that passes every other check still needs a reason.
  perform pg_temp.expect_fail('scout without a selection reason',
    format('insert into public.scouts (company_id, student_id, internship_id, message) values (%L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a2, 'Let us talk'), 'validation: scout selection reason%');
  perform pg_temp.expect_fail('scout with a blank selection reason',
    format('insert into public.scouts (company_id, student_id, internship_id, selection_reason, message) values (%L, %L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a2, '   ', 'Let us talk'), 'validation: scout selection reason%');

  insert into public.scouts (id, company_id, student_id, internship_id, selection_reason, message)
  values (v_scout_id, v_company_a, v_student_a, v_int_a2, 'Strong project evidence', 'Let us talk');
  perform pg_temp.expect_count('pending scout opens no conversation (Task 13 ⑥)',
    format('select count(*) from public.conversations where student_id = %L and internship_id = %L', v_student_a, v_int_a2), 0);
  perform pg_temp.expect_fail('company opens a conversation on a pending scout',
    format('insert into public.conversations (student_id, company_id, internship_id) values (%L, %L, %L)', v_student_a, v_company_a, v_int_a2),
    'forbidden:%');
  perform pg_temp.expect_fail('conversation without a listing',
    format('insert into public.conversations (student_id, company_id) values (%L, %L)', v_student_a, v_company_a),
    'validation:%');
  perform pg_temp.expect_fail('conversation on another company''s listing',
    format('insert into public.conversations (student_id, company_id, internship_id) values (%L, %L, %L)', v_student_a, v_company_a, v_int_b1),
    'forbidden:%');
  perform pg_temp.expect_fail('duplicate pending scout',
    format('insert into public.scouts (company_id, student_id, internship_id, message) values (%L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a2, 'Again'), 'conflict:%');

  -- #108: the company's own update is filtered by RLS (0 rows), not an exception.
  perform pg_temp.expect_rows('company self-accepts its scout',
    format('update public.scouts set status = %L where id = %L', 'accepted', v_scout_id), 0);
  perform pg_temp.expect_count('scout still pending after company update',
    format('select count(*) from public.scouts where id = %L and status = %L', v_scout_id, 'pending'), 1);

  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_count('student notified of scout',
    format('select count(*) from public.notifications where recipient_user_id = %L and title_key = %L', v_student_a, 'notif.scout_received'), 1);
  perform pg_temp.expect_rows('student accepts scout',
    format('update public.scouts set status = %L where id = %L', 'accepted', v_scout_id), 1);
  select id into v_scout_conv_id from public.conversations
   where student_id = v_student_a and company_id = v_company_a and internship_id = v_int_a2 and scout_id = v_scout_id;
  if v_scout_conv_id is null then raise exception 'FAIL: accepted scout did not open a conversation for its listing'; end if;
  perform pg_temp.expect_count('accepted scout creates no application (Task 13 ⑥)',
    format('select count(*) from public.applications where student_id = %L and internship_id = %L', v_student_a, v_int_a2), 0);
  perform pg_temp.expect_fail('terminal scout changes again',
    format('update public.scouts set status = %L where id = %L', 'declined', v_scout_id));

  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_count('company A notified of scout reply',
    format('select count(*) from public.notifications where recipient_user_id = %L and title_key = %L and params->>%L = %L',
      v_company_user_a, 'notif.scout_replied', 'status', 'accepted'), 1);
  perform pg_temp.expect_count('accepted scout notification links to the new thread',
    format('select count(*) from public.notifications where recipient_user_id = %L and title_key = %L and link_path = %L',
      v_company_user_a, 'notif.scout_replied', '/company/messages?thread=' || v_scout_conv_id), 1);
  perform pg_temp.act_as(v_company_user_a2);
  perform pg_temp.expect_count('co-member notified of scout reply',
    format('select count(*) from public.notifications where recipient_user_id = %L and title_key = %L', v_company_user_a2, 'notif.scout_replied'), 1);
  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_fail('accepted scout blocks another scout',
    format('insert into public.scouts (company_id, student_id, internship_id, message) values (%L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a2, 'Again'), 'conflict:%');

  -- =========================================================================
  -- 7. Messages (D6)
  -- =========================================================================
  perform pg_temp.act_as(v_student_a);
  select id into v_conv_id from public.conversations
   where student_id = v_student_a and company_id = v_company_a and internship_id = v_int_a1;
  if v_conv_id is null then raise exception 'FAIL: application did not open a conversation'; end if;
  perform pg_temp.expect_count('student sees one thread per listing',
    format('select count(*) from public.conversations where student_id = %L and company_id = %L', v_student_a, v_company_a), 2);

  perform pg_temp.act_as(v_company_user_a);
  insert into public.messages (conversation_id, sender_user_id, sender_role, body, read_at, created_at)
  values (v_conv_id, v_company_user_a, 'company', 'Hello from recruiter A', now(), '2000-01-01T00:00:00Z')
  returning id into v_msg_a1;
  perform pg_temp.expect_count('insert forces read_at null and created_at now',
    format('select count(*) from public.messages where id = %L and read_at is null and created_at > %L', v_msg_a1, '2020-01-01'), 1);
  perform pg_temp.expect_rows('sender marks own message read',
    format('update public.messages set read_at = now() where id = %L', v_msg_a1), 0);

  perform pg_temp.act_as(v_company_user_a2);
  insert into public.messages (conversation_id, sender_user_id, sender_role, body)
  values (v_conv_id, v_company_user_a2, 'company', 'Hello from recruiter A2')
  returning id into v_msg_a2;
  perform pg_temp.expect_rows('co-member marks colleague message read',
    format('update public.messages set read_at = now() where id = %L', v_msg_a1), 0);

  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_count('student message notification uses company name',
    format('select count(*) from public.notifications where recipient_user_id = %L and kind = %L and params->>%L = %L',
      v_student_a, 'message', 'senderName', 'Company A'), 2);
  perform pg_temp.expect_count('message notification carries thread id and listing title',
    format('select count(*) from public.notifications where recipient_user_id = %L and kind = %L and params->>%L = %L and params->>%L = %L',
      v_student_a, 'message', 'conversationId', v_conv_id, 'internshipTitle', 'Frontend Intern A'), 2);
  perform pg_temp.expect_fail('student sends as company',
    format('insert into public.messages (conversation_id, sender_user_id, sender_role, body) values (%L, %L, %L, %L)',
      v_conv_id, v_student_a, 'company', 'Forged'));
  perform pg_temp.expect_fail('student sends as recruiter',
    format('insert into public.messages (conversation_id, sender_user_id, sender_role, body) values (%L, %L, %L, %L)',
      v_conv_id, v_company_user_a, 'company', 'Forged'));
  perform pg_temp.expect_fail('recipient rewrites message body',
    format('update public.messages set body = %L where id = %L', 'Tampered', v_msg_a1), null, '42501');
  perform pg_temp.expect_fail('recipient moves message to another conversation',
    format('update public.messages set conversation_id = %L where id = %L', gen_random_uuid(), v_msg_a1), null, '42501');
  perform pg_temp.expect_fail('recipient rewrites sender role',
    format('update public.messages set sender_role = %L where id = %L', 'student', v_msg_a1), null, '42501');
  insert into public.messages (conversation_id, sender_user_id, sender_role, body)
  values (v_conv_id, v_student_a, 'student', 'Hi company')
  returning id into v_msg_student;

  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_count('third-party company reads messages',
    format('select count(*) from public.messages where conversation_id = %L', v_conv_id), 0);
  perform pg_temp.expect_rows('third-party company marks messages read',
    format('update public.messages set read_at = now() where conversation_id = %L', v_conv_id), 0);
  perform pg_temp.expect_fail('third-party company calls mark_conversation_read',
    format('select public.mark_conversation_read(%L)', v_conv_id), 'forbidden:%');
  perform pg_temp.expect_fail('third-party company posts into conversation',
    format('insert into public.messages (conversation_id, sender_user_id, sender_role, body) values (%L, %L, %L, %L)',
      v_conv_id, v_company_user_b, 'company', 'Spam'));

  -- Task 14 ①: a (legacy) thread without an application or accepted scout accepts no messages.
  execute 'reset role';
  alter table public.conversations disable trigger trg_conversations_before_insert;
  insert into public.conversations (student_id, company_id, internship_id) values (v_student_b, v_company_b, v_int_b1);
  alter table public.conversations enable trigger trg_conversations_before_insert;
  execute 'set local role authenticated';
  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_fail('message in a thread without application or accepted scout',
    format('insert into public.messages (conversation_id, sender_user_id, sender_role, body) select id, %L, %L, %L from public.conversations where student_id = %L and company_id = %L',
      v_company_user_b, 'company', 'Hello', v_student_b, v_company_b), 'forbidden: messaging requires%');

  -- mark_conversation_read as recruiter A2: only the student's message is marked read,
  -- and only A2's own message notifications for this thread.
  perform pg_temp.act_as(v_company_user_a2);
  perform public.mark_conversation_read(v_conv_id);
  perform pg_temp.expect_count('student message marked read by company side',
    format('select count(*) from public.messages where id = %L and read_at is not null', v_msg_student), 1);
  perform pg_temp.expect_count('company messages untouched by company-side read',
    format('select count(*) from public.messages where id in (%L, %L) and read_at is null', v_msg_a1, v_msg_a2), 2);
  perform pg_temp.expect_count('caller message notifications marked read',
    format('select count(*) from public.notifications where recipient_user_id = %L and kind = %L and is_read = false', v_company_user_a2, 'message'), 0);
  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_count('co-member notifications untouched',
    format('select count(*) from public.notifications where recipient_user_id = %L and kind = %L and is_read = false', v_company_user_a, 'message'), 1);

  perform pg_temp.act_as(v_student_a);
  perform public.mark_conversation_read(v_conv_id);
  perform pg_temp.expect_count('company messages marked read by student',
    format('select count(*) from public.messages where id in (%L, %L) and read_at is not null', v_msg_a1, v_msg_a2), 2);
  perform pg_temp.expect_count('student message notifications marked read',
    format('select count(*) from public.notifications where recipient_user_id = %L and kind = %L and is_read = false', v_student_a, 'message'), 0);
  select read_at into v_ts from public.messages where id = v_msg_a1;
  update public.messages set read_at = null where id = v_msg_a1;
  perform pg_temp.expect_count('read_at cannot be reset',
    format('select count(*) from public.messages where id = %L and read_at = %L', v_msg_a1, v_ts), 1);

  -- =========================================================================
  -- 8. Notification forgery
  -- =========================================================================
  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_fail('student forges own notification',
    format('insert into public.notifications (recipient_user_id, kind, title_key) values (%L, %L, %L)', v_student_a, 'scout', 'notif.scout_received'),
    null, '42501');
  perform pg_temp.expect_fail('student forges company notification',
    format('insert into public.notifications (recipient_user_id, kind, title_key) values (%L, %L, %L)', v_company_user_a, 'application', 'notif.application_received'),
    null, '42501');
  perform pg_temp.expect_rows('student marks company notifications read',
    format('update public.notifications set is_read = true where recipient_user_id = %L', v_company_user_a), 0);
  perform pg_temp.expect_fail('student rewrites own notification content',
    format('update public.notifications set title_key = %L where recipient_user_id = %L', 'notif.hacked', v_student_a), null, '42501');
  perform pg_temp.expect_fail('student deletes notifications',
    format('delete from public.notifications where recipient_user_id = %L', v_student_a), null, '42501');
  select count(*) into v_count from public.notifications where recipient_user_id = v_student_a;
  perform pg_temp.expect_rows('student marks own notifications read',
    format('update public.notifications set is_read = true where recipient_user_id = %L', v_student_a), v_count);

  -- =========================================================================
  -- 9. Practical tasks & evaluations (D7)
  -- =========================================================================
  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_fail('unconnected company assigns task',
    format('insert into public.practical_tasks (company_id, student_id, internship_id, title, description) values (%L, %L, %L, %L, %L)',
      v_company_b, v_student_a, v_int_b1, 'Task', 'Do it'), 'forbidden:%');
  perform pg_temp.expect_fail('company B evaluates on company A listing',
    format('insert into public.evaluations (company_id, student_id, internship_id, practical_skill, problem_solving, learning_drive, communication) values (%L, %L, %L, 3, 3, 3, 3)',
      v_company_b, v_student_a, v_int_a1), 'forbidden:%');
  perform pg_temp.expect_fail('company B writes evaluation as company A',
    format('insert into public.evaluations (company_id, student_id, internship_id, practical_skill, problem_solving, learning_drive, communication) values (%L, %L, %L, 3, 3, 3, 3)',
      v_company_a, v_student_a, v_int_a1), null, '42501');
  perform pg_temp.expect_fail('company B evaluates unconnected student',
    format('insert into public.evaluations (company_id, student_id, internship_id, practical_skill, problem_solving, learning_drive, communication) values (%L, %L, %L, 3, 3, 3, 3)',
      v_company_b, v_student_a, v_int_b1), 'forbidden:%');

  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_rows('connected company assigns task',
    format('insert into public.practical_tasks (company_id, student_id, internship_id, title, description) values (%L, %L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a1, 'Task', 'Do it'), 1);
  perform pg_temp.expect_rows('connected company evaluates (insert)',
    format('insert into public.evaluations (company_id, student_id, internship_id, practical_skill, problem_solving, learning_drive, communication, comment) values (%L, %L, %L, 4, 4, 5, 4, %L)
            on conflict (company_id, student_id, internship_id) do update set comment = excluded.comment',
      v_company_a, v_student_a, v_int_a1, 'Private company note'), 1);
  perform pg_temp.expect_rows('connected company evaluates (upsert update)',
    format('insert into public.evaluations (company_id, student_id, internship_id, practical_skill, problem_solving, learning_drive, communication, comment) values (%L, %L, %L, 5, 4, 5, 4, %L)
            on conflict (company_id, student_id, internship_id) do update set practical_skill = excluded.practical_skill, comment = excluded.comment',
      v_company_a, v_student_a, v_int_a1, 'Updated note'), 1);

  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_count('company B reads company A evaluation',
    format('select count(*) from public.evaluations where student_id = %L', v_student_a), 0);
  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_count('student reads company evaluation',
    format('select count(*) from public.evaluations where student_id = %L', v_student_a), 0);
  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_count('unconnected student reads company contacts',
    format('select count(*) from public.company_contacts where company_id = %L', v_company_a), 0);

  -- =========================================================================
  -- 10. Application notifications & withdrawal (D5)
  -- =========================================================================
  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_rows('company moves application to reviewing',
    format('update public.applications set status = %L where id = %L', 'reviewing', v_application_id), 1);
  perform pg_temp.expect_fail('company moves application backwards (reviewing -> submitted)',
    format('update public.applications set status = %L where id = %L', 'submitted', v_application_id));
  perform pg_temp.expect_rows('company updates next step only',
    format('update public.applications set next_step_note = %L where id = %L', 'Prepare a demo', v_application_id), 1);

  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_count('student notified of status and next-step changes',
    format('select count(*) from public.notifications where recipient_user_id = %L and title_key = %L', v_student_a, 'notif.application_status_changed'), 2);
  perform pg_temp.expect_count('status notifications link to the application',
    format('select count(*) from public.notifications where recipient_user_id = %L and title_key = %L and link_path = %L',
      v_student_a, 'notif.application_status_changed', '/applications?id=' || v_application_id), 2);
  perform pg_temp.expect_rows('student withdraws',
    format('update public.applications set status = %L where id = %L', 'withdrawn', v_application_id), 1);
  perform pg_temp.expect_count('withdrawal does not notify the student',
    format('select count(*) from public.notifications where recipient_user_id = %L and title_key in (%L, %L)',
      v_student_a, 'notif.application_status_changed', 'notif.application_withdrawn'), 2);

  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_count('withdrawal notifies company members',
    format('select count(*) from public.notifications where recipient_user_id = %L and title_key = %L', v_company_user_a, 'notif.application_withdrawn'), 1);
  perform pg_temp.expect_fail('company reopens a withdrawn (terminal) application',
    format('update public.applications set status = %L where id = %L', 'reviewing', v_application_id));

  -- =========================================================================
  -- 11. Closed-listing visibility for students with history (D3)
  -- =========================================================================
  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_rows('company closes listing',
    format('update public.internships set status = %L where id = %L', 'closed', v_int_a1), 1);

  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_count('applicant still reads closed listing',
    format('select count(*) from public.internships where id = %L', v_int_a1), 1);
  perform pg_temp.expect_count('applicant still reads closed listing skills',
    format('select count(*) from public.internship_skills where internship_id = %L', v_int_a1), 1);
  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_fail('cannot apply to closed listing',
    format('insert into public.applications (student_id, internship_id, company_id, cover_message) values (%L, %L, %L, %L)',
      v_student_b, v_int_a1, v_company_a, 'Late'), 'validation: not_published%');
  perform pg_temp.expect_count('unrelated student cannot read closed listing',
    format('select count(*) from public.internships where id = %L', v_int_a1), 0);
  perform pg_temp.expect_count('unrelated student cannot read closed listing skills',
    format('select count(*) from public.internship_skills where internship_id = %L', v_int_a1), 0);

  -- =========================================================================
  -- 12. Delete restrict (D4)
  -- =========================================================================
  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_fail('delete listing with history',
    format('delete from public.internships where id = %L', v_int_a1), 'conflict:%');
  perform pg_temp.expect_fail('delete listing with scout history',
    format('delete from public.internships where id = %L', v_int_a2), 'conflict:%');
  perform pg_temp.expect_rows('delete listing without history',
    format('delete from public.internships where id = %L', v_int_a_spare), 1);
  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_rows('company B deletes company A listing',
    format('delete from public.internships where id = %L', v_int_a_draft), 0);

  -- =========================================================================
  -- 13. Weekly hours (D10) & project gallery (D9)
  -- =========================================================================
  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_fail('logo with non-http url (Task 07 ①)',
    format('update public.companies set logo_url = %L where id = %L', 'data:image/png;base64,AAAA', v_company_a), null, '23514');
  perform pg_temp.expect_rows('valid logo url',
    format('update public.companies set logo_url = %L where id = %L', 'https://example.test/logo.png', v_company_a), 1);
  perform pg_temp.expect_rows('company address can be set (Task 07 ①)',
    format('update public.companies set address = %L where id = %L', 'Synthetic Street 1, Hanoi', v_company_a), 1);
  perform pg_temp.expect_fail('company address over 300 characters',
    format('update public.companies set address = repeat(%L, 301) where id = %L', 'a', v_company_a), null, '23514');
  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_rows('company B edits company A address',
    format('update public.companies set address = %L where id = %L', 'Hijacked', v_company_a), 0);
  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_fail('weekly hours min > max',
    format('insert into public.internships (company_id, title, description, weekly_hours_min, weekly_hours_max) values (%L, %L, %L, 20, 10)',
      v_company_a, 'Bad hours', 'X'), null, '23514');
  perform pg_temp.expect_fail('weekly hours above 60',
    format('insert into public.internships (company_id, title, description, weekly_hours_min, weekly_hours_max) values (%L, %L, %L, 10, 61)',
      v_company_a, 'Bad hours', 'X'), null, '23514');
  perform pg_temp.expect_rows('valid weekly hours',
    format('insert into public.internships (company_id, title, description, weekly_hours_min, weekly_hours_max, status) values (%L, %L, %L, 10, 20, %L)',
      v_company_a, 'Good hours', 'X', 'draft'), 1);

  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_fail('gallery with 7 images',
    format('update public.projects set gallery_urls = array_fill(%L::text, array[7]) where id = %L', 'https://example.test/a.png', v_project_a),
    null, '23514');
  perform pg_temp.expect_fail('gallery with non-http url',
    format('update public.projects set gallery_urls = array[%L] where id = %L', 'javascript:alert(1)', v_project_a), null, '23514');
  perform pg_temp.expect_rows('valid gallery',
    format('update public.projects set gallery_urls = array[%L, %L] where id = %L',
      'https://example.test/a.png', 'http://example.test/b.png', v_project_a), 1);
  perform pg_temp.expect_rows('project technologies can be set (Task 06 ②)',
    format('update public.projects set technologies = %L where id = %L', 'React, Node.js, PostgreSQL', v_project_a), 1);
  perform pg_temp.expect_fail('project technologies over 300 characters',
    format('update public.projects set technologies = repeat(%L, 301) where id = %L', 'a', v_project_a), null, '23514');
  perform pg_temp.expect_fail('avatar with non-http url (Task 05 ②)',
    format('update public.student_profiles set avatar_url = %L where user_id = %L', 'javascript:alert(1)', v_student_a), null, '23514');
  perform pg_temp.expect_rows('valid avatar url',
    format('update public.student_profiles set avatar_url = %L where user_id = %L', 'https://example.test/avatar.png', v_student_a), 1);
  perform pg_temp.expect_rows('avatar can be cleared',
    format('update public.student_profiles set avatar_url = %L where user_id = %L', '', v_student_a), 1);
  perform pg_temp.expect_fail('student profile unknown location',
    format('update public.student_profiles set preferred_locations = array[%L] where user_id = %L', 'atlantis', v_student_a), null, '23514');

  -- =========================================================================
  -- 14. Atomic replacement RPCs (D8)
  -- =========================================================================
  perform pg_temp.act_as(v_student_a);
  perform public.replace_student_skills(jsonb_build_array(
    jsonb_build_object('skill_id', v_skill_html, 'self_level', 3, 'practice_months', 4, 'note', 'n'),
    jsonb_build_object('skill_id', v_skill_react)));
  perform pg_temp.expect_count('replace_student_skills inserts',
    format('select count(*) from public.student_skills where student_id = %L', v_student_a), 2);
  perform public.replace_student_skills('[]'::jsonb);
  perform pg_temp.expect_count('replace_student_skills clears',
    format('select count(*) from public.student_skills where student_id = %L', v_student_a), 0);
  perform pg_temp.expect_fail('replace_student_skills rolls back on bad level',
    format('select public.replace_student_skills(%L::jsonb)', jsonb_build_array(jsonb_build_object('skill_id', v_skill_html, 'self_level', 9))::text),
    null, '23514');
  perform public.replace_project_skills(v_project_a, array[v_skill_html, v_skill_css]);
  perform pg_temp.expect_count('replace_project_skills inserts',
    format('select count(*) from public.project_skills where project_id = %L', v_project_a), 2);
  perform public.replace_project_skills(v_project_a, array[v_skill_css]);
  perform pg_temp.expect_count('replace_project_skills prunes',
    format('select count(*) from public.project_skills where project_id = %L', v_project_a), 1);
  perform public.replace_achievement_skills(v_achievement_a, array[v_skill_html]);
  perform pg_temp.expect_count('replace_achievement_skills inserts',
    format('select count(*) from public.achievement_skills where achievement_id = %L', v_achievement_a), 1);

  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_fail('company calls replace_student_skills',
    'select public.replace_student_skills(''[]''::jsonb)', 'forbidden:%');
  perform public.replace_internship_skills(v_int_a2, jsonb_build_array(
    jsonb_build_object('skill_id', v_skill_html, 'importance', 'required', 'min_level', 2),
    jsonb_build_object('skill_id', v_skill_css, 'importance', 'preferred', 'min_level', 1)));
  perform pg_temp.expect_count('replace_internship_skills inserts',
    format('select count(*) from public.internship_skills where internship_id = %L', v_int_a2), 2);

  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_fail('company B replaces company A listing skills',
    format('select public.replace_internship_skills(%L, %L::jsonb)', v_int_a2, '[]'), 'forbidden:%');

  -- Internal helpers are not callable by clients (#118).
  perform pg_temp.expect_fail('authenticated calls has_student_company_connection',
    format('select public.has_student_company_connection(%L, %L)', v_student_a, v_company_a), null, '42501');
  perform pg_temp.expect_fail('authenticated calls has_messaging_connection',
    format('select public.has_messaging_connection(%L, %L, %L)', v_student_a, v_company_a, v_int_a1), null, '42501');

  -- =========================================================================
  -- 15a. Non-party probes learn nothing (ISSUE-004) & student isolation
  -- =========================================================================
  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_fail('non-member scout probe gets a generic error',
    format('insert into public.scouts (company_id, student_id, internship_id, message) values (%L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a2, 'Probe'), 'forbidden: not a member%', '42501');
  perform pg_temp.expect_fail('non-member task probe gets a generic error',
    format('insert into public.practical_tasks (company_id, student_id, internship_id, title, description) values (%L, %L, %L, %L, %L)',
      v_company_a, v_student_a, v_int_a1, 'Probe', 'Probe'), 'forbidden: not a member%', '42501');
  perform pg_temp.expect_fail('non-member evaluation probe gets a generic error',
    format('insert into public.evaluations (company_id, student_id, internship_id, practical_skill, problem_solving, learning_drive, communication) values (%L, %L, %L, 3, 3, 3, 3)',
      v_company_a, v_student_a, v_int_a1), 'forbidden: not a member%', '42501');
  perform pg_temp.expect_fail('non-party conversation probe (company) gets a generic error',
    format('insert into public.conversations (student_id, company_id, internship_id) values (%L, %L, %L)',
      v_student_a, v_company_a, v_int_a2), 'forbidden: not a party%', '42501');
  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_fail('non-party conversation probe (student) gets a generic error',
    format('insert into public.conversations (student_id, company_id, internship_id) values (%L, %L, %L)',
      v_student_a, v_company_a, v_int_a1), 'forbidden: not a party%', '42501');
  perform pg_temp.expect_count('student B reads student A applications',
    format('select count(*) from public.applications where student_id = %L', v_student_a), 0);
  perform pg_temp.expect_count('student B reads student A scouts',
    format('select count(*) from public.scouts where student_id = %L', v_student_a), 0);
  perform pg_temp.expect_count('student B reads student A conversations',
    format('select count(*) from public.conversations where student_id = %L', v_student_a), 0);
  perform pg_temp.expect_count('student B reads messages of student A threads',
    format('select count(*) from public.messages m join public.conversations c on c.id = m.conversation_id where c.student_id = %L', v_student_a), 0);
  perform pg_temp.expect_count('student B reads student A notifications',
    format('select count(*) from public.notifications where recipient_user_id = %L', v_student_a), 0);

  -- ISSUE-005: deadline checks evaluate "today" in Asia/Ho_Chi_Minh.
  select count(*) into v_count from pg_proc
   where proname in ('validate_application_insert', 'validate_scout_insert')
     and array_to_string(proconfig, ',') like '%TimeZone=Asia/Ho_Chi_Minh%';
  if v_count <> 2 then raise exception 'FAIL: deadline validators do not use the Asia/Ho_Chi_Minh date (% of 2)', v_count; end if;

  -- =========================================================================
  -- 16. Interview 2 revision (20261222000100)
  -- =========================================================================
  -- F2 ③④: pay is its own listing field; type, amounts and currency must agree.
  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_fail('paid listing without an amount (F2 ③)',
    format('update public.internships set salary_type = %L where id = %L', 'monthly', v_int_a2), null, '23514');
  perform pg_temp.expect_fail('pay maximum below the minimum',
    format('update public.internships set salary_type = %L, salary_min = 5000000, salary_max = 3000000 where id = %L', 'monthly', v_int_a2), null, '23514');
  perform pg_temp.expect_fail('undisclosed pay with an amount',
    format('update public.internships set salary_min = 1000 where id = %L', v_int_a2), null, '23514');
  perform pg_temp.expect_fail('unpaid listing with an amount',
    format('update public.internships set salary_type = %L, salary_min = 1000 where id = %L', 'unpaid', v_int_a2), null, '23514');
  perform pg_temp.expect_fail('unknown pay currency',
    format('update public.internships set salary_type = %L, salary_min = 1000, salary_currency = %L where id = %L', 'monthly', 'USD', v_int_a2), null, '23514');
  perform pg_temp.expect_fail('unknown pay type',
    format('update public.internships set salary_type = %L, salary_min = 1000 where id = %L', 'yearly', v_int_a2), null, '23514');
  perform pg_temp.expect_rows('monthly pay range',
    format('update public.internships set salary_type = %L, salary_min = 3000000, salary_max = 5000000, salary_currency = %L where id = %L', 'monthly', 'VND', v_int_a2), 1);
  perform pg_temp.expect_rows('hourly pay without a maximum',
    format('update public.internships set salary_type = %L, salary_min = 1200, salary_max = null, salary_currency = %L where id = %L', 'hourly', 'JPY', v_int_a2), 1);
  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_rows('company B edits company A pay',
    format('update public.internships set salary_type = %L, salary_min = null, salary_max = null where id = %L', 'unpaid', v_int_a2), 0);
  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_count('students read the pay of a published listing',
    format('select count(*) from public.internships where id = %L and salary_type = %L and salary_min = 1200 and salary_currency = %L', v_int_a2, 'hourly', 'JPY'), 1);

  -- F1 ③: optional desired pay.
  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_rows('desired pay (F1 ③)',
    format('update public.student_profiles set desired_salary_min = 4000000, desired_salary_unit = %L, desired_salary_currency = %L where user_id = %L', 'monthly', 'VND', v_student_a), 1);
  perform pg_temp.expect_fail('desired pay of zero',
    format('update public.student_profiles set desired_salary_min = 0 where user_id = %L', v_student_a), null, '23514');
  perform pg_temp.expect_fail('desired pay with an unknown unit',
    format('update public.student_profiles set desired_salary_unit = %L where user_id = %L', 'yearly', v_student_a), null, '23514');
  perform pg_temp.expect_rows('desired pay can be cleared',
    format('update public.student_profiles set desired_salary_min = null where user_id = %L', v_student_a), 1);
  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_rows('student B edits student A desired pay',
    format('update public.student_profiles set desired_salary_min = 1 where user_id = %L', v_student_a), 0);

  -- F2 ①②: public company information. The contact METHOD is public (DEC-010); the contact
  -- person and email stay in company_contacts, gated by a connection (DEC-008).
  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_rows('company products, work, mentors, selection steps, contact method (F2 ①②)',
    format('update public.companies set products = %L, business_content = %L, mentor_system = %L, selection_steps = array[%L, %L, %L], contact_method = %L where id = %L',
      'Synthetic product', 'Synthetic work', 'One mentor per intern', 'Document screening', 'Interview', 'Offer', 'Use the platform messages', v_company_a), 1);
  perform pg_temp.expect_fail('nine selection steps',
    format('update public.companies set selection_steps = array_fill(%L::text, array[9]) where id = %L', 'Step', v_company_a), null, '23514');
  perform pg_temp.expect_fail('blank selection step',
    format('update public.companies set selection_steps = array[%L] where id = %L', '  ', v_company_a), null, '23514');
  perform pg_temp.expect_fail('null selection step',
    format('update public.companies set selection_steps = array[null]::text[] where id = %L', v_company_a), null, '23514');
  perform pg_temp.expect_fail('selection step over 80 characters',
    format('update public.companies set selection_steps = array[repeat(%L, 81)] where id = %L', 'a', v_company_a), null, '23514');
  perform pg_temp.expect_fail('products over 1500 characters',
    format('update public.companies set products = repeat(%L, 1501) where id = %L', 'a', v_company_a), null, '23514');
  perform pg_temp.expect_fail('contact method over 500 characters',
    format('update public.companies set contact_method = repeat(%L, 501) where id = %L', 'a', v_company_a), null, '23514');
  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_rows('company B edits company A selection steps',
    format('update public.companies set selection_steps = array[%L] where id = %L', 'Hijacked', v_company_a), 0);
  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_count('an unconnected student reads the public company information',
    format('select count(*) from public.companies where id = %L and cardinality(selection_steps) = 3 and contact_method <> %L', v_company_a, ''), 1);
  perform pg_temp.expect_count('an unconnected student still cannot read the contact person',
    format('select count(*) from public.company_contacts where company_id = %L', v_company_a), 0);

  -- F1 ⑤: project attachments are links (no Storage).
  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_rows('project attachments (F1 ⑤)',
    format('update public.projects set attachments = %L::jsonb where id = %L',
      '[{"title":"Design document","url":"https://example.test/design.pdf"}]', v_project_a), 1);
  perform pg_temp.expect_fail('attachment with a non-http url',
    format('update public.projects set attachments = %L::jsonb where id = %L', '[{"title":"X","url":"javascript:alert(1)"}]', v_project_a), null, '23514');
  perform pg_temp.expect_fail('attachment without a title',
    format('update public.projects set attachments = %L::jsonb where id = %L', '[{"url":"https://example.test/a.pdf"}]', v_project_a), null, '23514');
  perform pg_temp.expect_fail('attachment with a blank title',
    format('update public.projects set attachments = %L::jsonb where id = %L', '[{"title":" ","url":"https://example.test/a.pdf"}]', v_project_a), null, '23514');
  perform pg_temp.expect_fail('six attachments',
    format('update public.projects set attachments = (select jsonb_agg(jsonb_build_object(%L, %L, %L, %L)) from generate_series(1, 6)) where id = %L',
      'title', 'File', 'url', 'https://example.test/f.pdf', v_project_a), null, '23514');
  perform pg_temp.expect_fail('attachments that are not an array',
    format('update public.projects set attachments = %L::jsonb where id = %L', '{"title":"X","url":"https://example.test/a.pdf"}', v_project_a), null, '23514');
  perform pg_temp.act_as(v_student_b);
  perform pg_temp.expect_rows('student B edits student A attachments',
    format('update public.projects set attachments = %L::jsonb where id = %L', '[]', v_project_a), 0);

  -- F4 ⑤: the reply text is written once, together with the answer, by the student only.
  perform pg_temp.act_as(v_company_user_b);
  insert into public.scouts (id, company_id, student_id, internship_id, selection_reason, message)
  values (v_scout_reply, v_company_b, v_student_a, v_int_b1, 'Data project evidence', 'Would you like to talk?');
  perform pg_temp.expect_rows('company writes a reply on its own scout',
    format('update public.scouts set response_message = %L where id = %L', 'Forged', v_scout_reply), 0);
  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_fail('reply over 1000 characters',
    format('update public.scouts set status = %L, response_message = repeat(%L, 1001) where id = %L', 'declined', 'a', v_scout_reply), null, '23514');
  perform pg_temp.expect_rows('student declines with a reply (F4 ⑤)',
    format('update public.scouts set status = %L, response_message = %L where id = %L', 'declined', 'Thank you for the offer.', v_scout_reply), 1);
  perform pg_temp.expect_fail('reply changed after the answer',
    format('update public.scouts set response_message = %L where id = %L', 'Changed', v_scout_reply));
  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_count('company reads the reply',
    format('select count(*) from public.scouts where id = %L and status = %L and response_message = %L', v_scout_reply, 'declined', 'Thank you for the offer.'), 1);

  -- Practical tasks ①②: deadline, evaluation criteria and a deliverable link.
  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_fail('task deadline in the past',
    format('insert into public.practical_tasks (company_id, student_id, internship_id, title, description, due_at) values (%L, %L, %L, %L, %L, now() - interval %L)',
      v_company_a, v_student_a, v_int_a1, 'Late task', 'X', '1 hour'), 'validation: task due date%');
  perform pg_temp.expect_fail('evaluation criteria over 1000 characters',
    format('insert into public.practical_tasks (company_id, student_id, internship_id, title, description, evaluation_criteria) values (%L, %L, %L, %L, %L, repeat(%L, 1001))',
      v_company_a, v_student_a, v_int_a1, 'Task', 'X', 'a'), null, '23514');
  perform pg_temp.expect_rows('task with a deadline and criteria',
    format('insert into public.practical_tasks (id, company_id, student_id, internship_id, title, description, due_at, evaluation_criteria, submission_url) values (%L, %L, %L, %L, %L, %L, now() + interval %L, %L, %L)',
      v_task_due, v_company_a, v_student_a, v_int_a1, 'Build a form', 'Validate inputs', '7 days', 'Correctness and readability', 'https://example.test/forged'), 1);
  perform pg_temp.expect_count('a new task starts without a deliverable link',
    format('select count(*) from public.practical_tasks where id = %L and submission_url = %L and status = %L', v_task_due, '', 'waiting'), 1);
  perform pg_temp.expect_rows('task that will be closed',
    format('insert into public.practical_tasks (id, company_id, student_id, internship_id, title, description, due_at) values (%L, %L, %L, %L, %L, %L, now() + interval %L)',
      v_task_closed, v_company_a, v_student_a, v_int_a1, 'Closed task', 'X', '1 day'), 1);

  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_fail('student moves the deadline',
    format('update public.practical_tasks set due_at = now() + interval %L where id = %L', '30 days', v_task_due), 'student cannot modify%');
  perform pg_temp.expect_fail('student edits the criteria',
    format('update public.practical_tasks set evaluation_criteria = %L where id = %L', 'Easy', v_task_due), 'student cannot modify%');
  perform pg_temp.expect_fail('empty submission without a link',
    format('update public.practical_tasks set submission = %L, submission_url = %L where id = %L', ' ', '', v_task_due), 'validation: submission is required%');
  perform pg_temp.expect_fail('deliverable link that is not http(s)',
    format('update public.practical_tasks set submission_url = %L where id = %L', 'javascript:alert(1)', v_task_due), null, '23514');
  perform pg_temp.expect_rows('submission with only a deliverable link (Task ②)',
    format('update public.practical_tasks set submission_url = %L where id = %L', 'https://example.test/repo', v_task_due), 1);
  perform pg_temp.expect_count('link-only submission is marked submitted',
    format('select count(*) from public.practical_tasks where id = %L and status = %L and submitted_at is not null', v_task_due, 'submitted'), 1);

  perform pg_temp.act_as(v_company_user_a);
  perform pg_temp.expect_fail('company edits the deliverable link',
    format('update public.practical_tasks set submission_url = %L where id = %L', 'https://example.test/other', v_task_due), 'company cannot modify%');
  perform pg_temp.expect_fail('company moves the deadline into the past',
    format('update public.practical_tasks set due_at = now() - interval %L where id = %L', '1 day', v_task_due), 'validation: task due date%');
  perform pg_temp.expect_rows('company extends the deadline',
    format('update public.practical_tasks set due_at = now() + interval %L where id = %L', '14 days', v_task_due), 1);
  perform pg_temp.expect_rows('company removes the deadline',
    format('update public.practical_tasks set due_at = null where id = %L', v_task_due), 1);
  perform pg_temp.act_as(v_company_user_b);
  perform pg_temp.expect_rows('company B edits company A criteria',
    format('update public.practical_tasks set evaluation_criteria = %L where id = %L', 'Hijacked', v_task_due), 0);

  -- A deadline that has passed closes the submission. now() is the transaction start time, so
  -- the test moves the deadline back with the update trigger switched off.
  execute 'reset role';
  alter table public.practical_tasks disable trigger trg_tasks_before_update;
  update public.practical_tasks set due_at = now() - interval '1 day' where id = v_task_closed;
  alter table public.practical_tasks enable trigger trg_tasks_before_update;
  execute 'set local role authenticated';
  perform pg_temp.act_as(v_student_a);
  perform pg_temp.expect_fail('submission after the deadline',
    format('update public.practical_tasks set submission = %L where id = %L', 'Late work', v_task_closed), 'validation: task deadline has passed%');

  -- =========================================================================
  -- 15. Anonymous access (#117, #118)
  -- =========================================================================
  execute 'reset role';
  execute 'set local role anon';
  perform pg_temp.act_as(null);
  perform pg_temp.expect_fail('anon reads student_profiles', 'select count(*) from public.student_profiles', null, '42501');
  perform pg_temp.expect_fail('anon reads applications', 'select count(*) from public.applications', null, '42501');
  perform pg_temp.expect_fail('anon reads company_contacts', 'select count(*) from public.company_contacts', null, '42501');
  perform pg_temp.expect_fail('anon reads internships', 'select count(*) from public.internships', null, '42501');
  perform pg_temp.expect_fail('anon calls has_student_company_connection',
    format('select public.has_student_company_connection(%L, %L)', v_student_a, v_company_a), null, '42501');
  perform pg_temp.expect_fail('anon calls has_messaging_connection',
    format('select public.has_messaging_connection(%L, %L, %L)', v_student_a, v_company_a, v_int_a1), null, '42501');
  perform pg_temp.expect_fail('anon calls can_view_student_portfolio',
    format('select public.can_view_student_portfolio(%L)', v_student_a), null, '42501');
  perform pg_temp.expect_fail('anon calls mark_conversation_read',
    format('select public.mark_conversation_read(%L)', v_conv_id), null, '42501');
  perform pg_temp.expect_fail('anon calls register_account_profile',
    'select public.register_account_profile(''company'', ''X'')', null, '42501');
  select count(*) into v_count from public.skills;
  if v_count < 20 then raise exception 'FAIL: anon cannot read canonical skills'; end if;

  execute 'reset role';
  raise notice 'ALL RLS SECURITY ASSERTIONS PASSED';
end $$;

rollback;
