-- MVP Phase 2 hardening (corrective migration; the two 20261209 migrations are treated as applied).
--
-- Covers the shared contract decisions D1-D10:
--   D1  scout rules (visibility, published listing, dedupe, no scout after an active application)
--   D2  application rules (published + deadline not passed)
--   D3  students keep read access to closed/draft listings they have history with
--   D4  internships with history cannot be deleted (FK on delete restrict + friendly trigger)
--   D5  notification fan-out (withdrawal -> company, scout reply -> company, company name as sender)
--   D6  messages: only read_at is updatable by the recipient side; mark_conversation_read RPC
--   D7  tasks/evaluations require an application or scout connection
--   D8  atomic child-row replacement RPCs
--   D9  projects.gallery_urls
--   D10 weekly hours ordering
-- plus grant/execute tightening for SECURITY DEFINER helpers.
--
-- Spec alignment with docs/MVP_SPEC.md (Team A workbook), which wins over D1-D11:
--   Task 07 ⑥  new scouts only for published AND not-expired listings
--   Task 13 ⑥ / Task 14 ①②  a conversation exists, and messages may be sent, only when the
--              student applied to that company's listing or ACCEPTED a scout for it; every
--              conversation carries its listing (conversations.internship_id, one per
--              student + company + listing); a pending scout opens no conversation
--   Task 14 ⑦  notification links/params point at the related application/scout/thread
--   Task 05 ②  student_profiles.avatar_url, Task 07 ①  companies.logo_url (optional http(s) URLs)
--
-- Error message convention for domain violations raised here (SQLSTATE P0001):
--   'conflict: ...'   -> ServiceError('conflict')
--   'forbidden: ...'  -> ServiceError('forbidden')
--   'validation: ...' -> ServiceError('validation')
--
-- The migration is written to be re-runnable (create or replace / drop ... if exists).

-- ---------------------------------------------------------------------------
-- 0. Helpers
-- ---------------------------------------------------------------------------

-- True when the calling student has an application, scout, practical task or saved
-- row that references the internship (D3). SECURITY DEFINER so internship RLS does
-- not recurse into the policies of the referencing tables; it only ever inspects
-- rows owned by auth.uid().
create or replace function public.student_has_internship_history(target_internship_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select auth.uid() is not null and (
    exists (select 1 from public.applications a where a.internship_id = target_internship_id and a.student_id = auth.uid())
    or exists (select 1 from public.scouts s where s.internship_id = target_internship_id and s.student_id = auth.uid())
    or exists (select 1 from public.practical_tasks t where t.internship_id = target_internship_id and t.student_id = auth.uid())
    or exists (select 1 from public.saved_internships si where si.internship_id = target_internship_id and si.student_id = auth.uid())
  );
$$;

-- Task 13 ⑥ / Task 14 ①: messaging is allowed when the student applied to the company's
-- listing or accepted a scout from the company for it. p_internship_id null (legacy
-- conversations without a listing) accepts any listing of the company. Internal helper:
-- only used inside SECURITY DEFINER triggers and the migration itself.
create or replace function public.has_messaging_connection(p_student_id uuid, p_company_id uuid, p_internship_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.applications a
    where a.student_id = p_student_id
      and a.company_id = p_company_id
      and (p_internship_id is null or a.internship_id = p_internship_id)
  ) or exists (
    select 1 from public.scouts s
    where s.student_id = p_student_id
      and s.company_id = p_company_id
      and s.status = 'accepted'
      and (p_internship_id is null or s.internship_id = p_internship_id)
  );
$$;

-- Validates a project gallery: every element is an http(s) URL of at most 2000 chars (D9).
create or replace function public.is_valid_gallery_urls(p_urls text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(
    (select bool_and(u is not null and char_length(u) <= 2000 and u ~* '^https?://[^[:space:]]+$')
       from unnest(p_urls) as u),
    true
  );
$$;

-- A scout no longer grants portfolio access on its own (D1): only the owner, the
-- visibility setting, or an application to the viewer's company opens a portfolio.
create or replace function public.can_view_student_portfolio(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.student_profiles sp
    where sp.user_id = target_student_id
      and (
        sp.user_id = auth.uid()
        or (sp.portfolio_visibility = 'public' and auth.uid() is not null)
        or (sp.portfolio_visibility = 'companies' and public.current_user_role() = 'company')
        or exists (
          select 1 from public.applications a
          where a.student_id = sp.user_id and public.is_company_member(a.company_id)
        )
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- 1. Data constraints (D9, D10, student profile bounds)
--    New constraints are added NOT VALID (enforced for new writes immediately) and
--    then validated when existing rows allow it, so the migration never fails on
--    legacy data.
-- ---------------------------------------------------------------------------

alter table public.projects
  add column if not exists gallery_urls text[] not null default '{}';

alter table public.projects drop constraint if exists projects_gallery_urls_check;
alter table public.projects add constraint projects_gallery_urls_check
  check (cardinality(gallery_urls) <= 6 and public.is_valid_gallery_urls(gallery_urls)) not valid;

alter table public.internships drop constraint if exists internships_weekly_hours_order_check;
alter table public.internships add constraint internships_weekly_hours_order_check
  check (weekly_hours_min is null or weekly_hours_max is null or weekly_hours_min <= weekly_hours_max) not valid;

alter table public.student_profiles drop constraint if exists student_profiles_text_lengths_check;
alter table public.student_profiles add constraint student_profiles_text_lengths_check
  check (
    char_length(full_name) <= 100
    and char_length(university) <= 100
    and char_length(major) <= 100
    and char_length(academic_year) <= 40
    and char_length(career_goal) <= 1000
    and char_length(bio) <= 1500
    and char_length(schedule_notes) <= 400
    and char_length(template_used) <= 60
  ) not valid;

alter table public.student_profiles drop constraint if exists student_profiles_option_arrays_check;
alter table public.student_profiles add constraint student_profiles_option_arrays_check
  check (
    preferred_work_modes <@ array['online', 'offline', 'hybrid']::text[]
    and preferred_locations <@ array['hanoi', 'hcmc', 'danang', 'tokyo', 'remote']::text[]
    and desired_industries <@ array['web_software', 'data_ai', 'qa_testing', 'ui_ux_design', 'cloud_enterprise']::text[]
    and cardinality(desired_roles) <= 20
  ) not valid;

-- Task 05 ② avatar / Task 07 ① logo: optional image URL ('' = none).
alter table public.student_profiles
  add column if not exists avatar_url text not null default '';
alter table public.companies
  add column if not exists logo_url text not null default '';

alter table public.student_profiles drop constraint if exists student_profiles_avatar_url_check;
alter table public.student_profiles add constraint student_profiles_avatar_url_check
  check (avatar_url = '' or (char_length(avatar_url) <= 2000 and avatar_url ~* '^https?://[^[:space:]]+$')) not valid;

alter table public.companies drop constraint if exists companies_logo_url_check;
alter table public.companies add constraint companies_logo_url_check
  check (logo_url = '' or (char_length(logo_url) <= 2000 and logo_url ~* '^https?://[^[:space:]]+$')) not valid;

do $$
declare
  v_item record;
begin
  for v_item in
    select * from (values
      ('student_profiles', 'student_profiles_avatar_url_check'),
      ('companies', 'companies_logo_url_check'),
      ('projects', 'projects_gallery_urls_check'),
      ('internships', 'internships_weekly_hours_order_check'),
      ('student_profiles', 'student_profiles_text_lengths_check'),
      ('student_profiles', 'student_profiles_option_arrays_check')
    ) as t(tbl, con)
  loop
    begin
      execute format('alter table public.%I validate constraint %I', v_item.tbl, v_item.con);
    exception when check_violation then
      raise notice 'constraint %.% left NOT VALID: existing rows violate it', v_item.tbl, v_item.con;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 1b. Task 14 ②: one conversation per student + company + listing
-- ---------------------------------------------------------------------------

alter table public.conversations
  add column if not exists internship_id uuid references public.internships(id) on delete set null;

-- Backfill legacy rows from their application / scout link, else the pair's latest
-- application or accepted scout. updated_at is preserved (inbox order unchanged).
alter table public.conversations disable trigger trg_conversations_updated_at;
update public.conversations c
   set internship_id = coalesce(
     (select a.internship_id from public.applications a where a.id = c.application_id),
     (select s.internship_id from public.scouts s where s.id = c.scout_id),
     (select a.internship_id from public.applications a
       where a.student_id = c.student_id and a.company_id = c.company_id
       order by a.created_at desc limit 1),
     (select s.internship_id from public.scouts s
       where s.student_id = c.student_id and s.company_id = c.company_id and s.status = 'accepted'
       order by s.created_at desc limit 1)
   )
 where c.internship_id is null;
alter table public.conversations enable trigger trg_conversations_updated_at;

-- The old one-thread-per-pair rule is replaced by one thread per listing.
alter table public.conversations drop constraint if exists conversations_student_id_company_id_key;
create unique index if not exists conversations_student_company_listing_key
  on public.conversations(student_id, company_id, internship_id);
create index if not exists idx_conversations_company on public.conversations(company_id);

-- Empty conversations without an application / accepted scout (e.g. opened by a pending
-- scout under the old trigger) are removed; threads with messages are kept read-only.
delete from public.conversations c
 where not exists (select 1 from public.messages m where m.conversation_id = c.id)
   and not public.has_messaging_connection(c.student_id, c.company_id, c.internship_id);

-- ---------------------------------------------------------------------------
-- 2. D4: internships with history cannot be deleted
-- ---------------------------------------------------------------------------

alter table public.applications drop constraint if exists applications_internship_id_fkey;
alter table public.applications add constraint applications_internship_id_fkey
  foreign key (internship_id) references public.internships(id) on delete restrict;

alter table public.scouts drop constraint if exists scouts_internship_id_fkey;
alter table public.scouts add constraint scouts_internship_id_fkey
  foreign key (internship_id) references public.internships(id) on delete restrict;

alter table public.practical_tasks drop constraint if exists practical_tasks_internship_id_fkey;
alter table public.practical_tasks add constraint practical_tasks_internship_id_fkey
  foreign key (internship_id) references public.internships(id) on delete restrict;

alter table public.evaluations drop constraint if exists evaluations_internship_id_fkey;
alter table public.evaluations add constraint evaluations_internship_id_fkey
  foreign key (internship_id) references public.internships(id) on delete restrict;

create index if not exists idx_scouts_internship on public.scouts(internship_id);
create index if not exists idx_tasks_internship on public.practical_tasks(internship_id);
create index if not exists idx_evaluations_internship on public.evaluations(internship_id);
create index if not exists idx_applications_internship on public.applications(internship_id);

-- Friendly error before the FK check fires (same outcome: the delete is refused).
create or replace function public.guard_internship_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.applications where internship_id = old.id)
     or exists (select 1 from public.scouts where internship_id = old.id)
     or exists (select 1 from public.practical_tasks where internship_id = old.id)
     or exists (select 1 from public.evaluations where internship_id = old.id) then
    raise exception 'conflict: internship has applications, scouts, tasks or evaluations; close it instead';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_internships_before_delete on public.internships;
create trigger trg_internships_before_delete
before delete on public.internships
for each row execute function public.guard_internship_delete();

-- ---------------------------------------------------------------------------
-- 3. D3: closed/draft listing visibility for students with history; D2 saved rows
-- ---------------------------------------------------------------------------

drop policy if exists internships_select_visible on public.internships;
create policy internships_select_visible on public.internships
for select to authenticated
using (
  status = 'published'
  or public.is_company_member(company_id)
  or public.student_has_internship_history(id)
);

drop policy if exists internship_skills_select_visible on public.internship_skills;
create policy internship_skills_select_visible on public.internship_skills
for select to authenticated
using (
  exists (
    select 1 from public.internships i
    where i.id = internship_id
      and (
        i.status = 'published'
        or public.is_company_member(i.company_id)
        or public.student_has_internship_history(i.id)
      )
  )
);

-- saved_internships: own rows only; new bookmarks only for published listings (#2).
drop policy if exists saved_internships_manage_own on public.saved_internships;
drop policy if exists saved_internships_select_own on public.saved_internships;
drop policy if exists saved_internships_delete_own on public.saved_internships;
drop policy if exists saved_internships_insert_published on public.saved_internships;

create policy saved_internships_select_own on public.saved_internships
for select to authenticated
using (student_id = auth.uid() and public.current_user_role() = 'student');

create policy saved_internships_delete_own on public.saved_internships
for delete to authenticated
using (student_id = auth.uid() and public.current_user_role() = 'student');

create policy saved_internships_insert_published on public.saved_internships
for insert to authenticated
with check (
  student_id = auth.uid()
  and public.current_user_role() = 'student'
  and exists (
    select 1 from public.internships i
    where i.id = internship_id and i.status = 'published'
  )
);

-- ---------------------------------------------------------------------------
-- 4. D2: applications
-- ---------------------------------------------------------------------------

create or replace function public.validate_application_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_internship public.internships%rowtype;
  v_bad_project boolean;
begin
  select * into v_internship from public.internships where id = new.internship_id;
  if not found then
    raise exception 'validation: internship_not_found';
  end if;
  if v_internship.status <> 'published' then
    raise exception 'validation: not_published';
  end if;
  if v_internship.application_deadline is not null and v_internship.application_deadline < current_date then
    raise exception 'validation: deadline_passed';
  end if;
  new.company_id := v_internship.company_id;
  new.status := 'submitted';
  new.interview_at := null;
  new.interview_location := '';
  new.next_step_note := '';
  new.company_feedback := '';
  new.created_at := now();
  new.updated_at := now();

  select exists (
    select 1 from unnest(coalesce(new.selected_project_ids, '{}')) pid
    where not exists (
      select 1 from public.projects p where p.id = pid and p.student_id = new.student_id
    )
  ) into v_bad_project;
  if v_bad_project then
    raise exception 'validation: selected projects must belong to student';
  end if;
  return new;
end;
$$;

-- D5 / Task 14 ⑦: application notifications carry the application and listing ids and
-- link to the application itself. Task 14 ②: the application opens (or links) the
-- conversation for exactly this student + company + listing.
create or replace function public.after_application_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member record;
  v_title text;
  v_company_name text;
  v_student_name text;
  v_params jsonb;
begin
  select title into v_title from public.internships where id = new.internship_id;
  select name into v_company_name from public.companies where id = new.company_id;
  select full_name into v_student_name from public.student_profiles where user_id = new.student_id;
  v_params := jsonb_build_object(
    'internshipTitle', coalesce(v_title, ''),
    'applicationId', new.id::text,
    'internshipId', new.internship_id::text
  );

  if tg_op = 'INSERT' then
    insert into public.conversations (student_id, company_id, internship_id, application_id)
    values (new.student_id, new.company_id, new.internship_id, new.id)
    on conflict (student_id, company_id, internship_id) do update
      set application_id = coalesce(public.conversations.application_id, excluded.application_id);
  else
    -- Legacy applications without a thread get one; existing threads are not touched.
    insert into public.conversations (student_id, company_id, internship_id, application_id)
    values (new.student_id, new.company_id, new.internship_id, new.id)
    on conflict (student_id, company_id, internship_id) do nothing;
  end if;

  if tg_op = 'INSERT' then
    for v_member in select user_id from public.company_members where company_id = new.company_id loop
      insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
      values (
        v_member.user_id,
        'application',
        'notif.application_received',
        v_params || jsonb_build_object('studentName', coalesce(v_student_name, '')),
        '/company/applications?id=' || new.id::text
      );
    end loop;
  elsif tg_op = 'UPDATE' and new.status = 'withdrawn' and old.status is distinct from 'withdrawn' then
    -- Withdrawal is a student action: tell the company, not the student.
    for v_member in select user_id from public.company_members where company_id = new.company_id loop
      insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
      values (
        v_member.user_id,
        'application_status',
        'notif.application_withdrawn',
        v_params || jsonb_build_object('studentName', coalesce(v_student_name, ''), 'status', new.status),
        '/company/applications?id=' || new.id::text
      );
    end loop;
  elsif tg_op = 'UPDATE' and (
       new.status is distinct from old.status
    or new.interview_at is distinct from old.interview_at
    or new.interview_location is distinct from old.interview_location
    or new.next_step_note is distinct from old.next_step_note
    or new.company_feedback is distinct from old.company_feedback
  ) then
    insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
    values (
      new.student_id,
      'application_status',
      'notif.application_status_changed',
      v_params || jsonb_build_object('status', new.status, 'companyName', coalesce(v_company_name, '')),
      '/applications?id=' || new.id::text
    );
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. D1: scouts
-- ---------------------------------------------------------------------------

create or replace function public.validate_scout_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_internship public.internships%rowtype;
  v_visibility text;
begin
  select * into v_internship from public.internships where id = new.internship_id;
  if not found or v_internship.company_id is distinct from new.company_id then
    raise exception 'forbidden: scout internship must belong to company';
  end if;
  if v_internship.status <> 'published' then
    raise exception 'forbidden: internship is not published';
  end if;
  -- Task 07 ⑥: new scouts only for listings that have not expired.
  if v_internship.application_deadline is not null and v_internship.application_deadline < current_date then
    raise exception 'forbidden: internship deadline has passed';
  end if;

  select portfolio_visibility into v_visibility from public.student_profiles where user_id = new.student_id;
  if v_visibility is null or v_visibility not in ('companies', 'public') then
    raise exception 'forbidden: student is not available for scouting';
  end if;

  if exists (
    select 1 from public.scouts s
    where s.student_id = new.student_id
      and s.internship_id = new.internship_id
      and s.status in ('pending', 'accepted')
  ) then
    raise exception 'conflict: scout already exists for this student and internship';
  end if;

  if exists (
    select 1 from public.applications a
    where a.student_id = new.student_id
      and a.internship_id = new.internship_id
      and a.status in ('submitted', 'reviewing', 'interview', 'accepted')
  ) then
    raise exception 'conflict: student already applied to this internship';
  end if;

  new.status := 'pending';
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

-- Race-safe dedupe backstop (unique violation 23505 maps to conflict). Only created
-- when existing data has no duplicates, so the migration cannot fail on legacy rows.
do $$
begin
  if not exists (
    select 1 from public.scouts
    where status in ('pending', 'accepted')
    group by student_id, internship_id
    having count(*) > 1
  ) then
    execute 'create unique index if not exists scouts_one_active_per_listing
             on public.scouts(student_id, internship_id)
             where status in (''pending'', ''accepted'')';
  else
    raise notice 'scouts_one_active_per_listing not created: duplicate active scouts exist';
  end if;
end $$;

drop policy if exists scouts_insert_company on public.scouts;
create policy scouts_insert_company on public.scouts
for insert to authenticated
with check (public.is_company_member(company_id) and public.current_user_role() = 'company');

-- Task 13 ③ / Task 14 ⑦: the student is notified of a new scout (link to the scout).
-- A pending scout no longer opens a conversation (Task 13 ⑥ / Task 14 ①).
create or replace function public.after_scout_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_name text;
  v_title text;
begin
  select name into v_company_name from public.companies where id = new.company_id;
  select title into v_title from public.internships where id = new.internship_id;
  insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
  values (
    new.student_id,
    'scout',
    'notif.scout_received',
    jsonb_build_object(
      'companyName', coalesce(v_company_name, ''),
      'internshipTitle', coalesce(v_title, ''),
      'scoutId', new.id::text,
      'internshipId', new.internship_id::text
    ),
    '/invitations/' || new.id::text
  );
  return new;
end;
$$;

-- D5: scout reply -> company members. Task 13 ⑥: accepting opens the conversation for this
-- listing (no application is created, nothing is confirmed); the notification links to it.
create or replace function public.after_scout_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member record;
  v_title text;
  v_student_name text;
  v_conv_id uuid;
  v_link text;
  v_params jsonb;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  select title into v_title from public.internships where id = new.internship_id;
  select full_name into v_student_name from public.student_profiles where user_id = new.student_id;
  v_params := jsonb_build_object(
    'studentName', coalesce(v_student_name, ''),
    'status', new.status,
    'internshipTitle', coalesce(v_title, ''),
    'scoutId', new.id::text,
    'internshipId', new.internship_id::text
  );

  if new.status = 'accepted' then
    insert into public.conversations (student_id, company_id, internship_id, scout_id)
    values (new.student_id, new.company_id, new.internship_id, new.id)
    on conflict (student_id, company_id, internship_id) do update
      set scout_id = coalesce(public.conversations.scout_id, excluded.scout_id)
    returning id into v_conv_id;
    v_params := v_params || jsonb_build_object('conversationId', v_conv_id::text);
    v_link := '/company/messages?thread=' || v_conv_id::text;
  else
    v_link := '/company/scouts?id=' || new.id::text;
  end if;

  for v_member in select user_id from public.company_members where company_id = new.company_id loop
    insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
    values (v_member.user_id, 'scout', 'notif.scout_replied', v_params, v_link);
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_scouts_after_update on public.scouts;
create trigger trg_scouts_after_update
after update of status on public.scouts
for each row execute function public.after_scout_update();

-- ---------------------------------------------------------------------------
-- 6. D7: practical tasks and evaluations require a connection
-- ---------------------------------------------------------------------------

create or replace function public.validate_task_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
begin
  select company_id into v_company_id from public.internships where id = new.internship_id;
  if v_company_id is null or v_company_id is distinct from new.company_id then
    raise exception 'forbidden: task internship must belong to company';
  end if;
  if not public.has_student_company_connection(new.student_id, new.company_id) then
    raise exception 'forbidden: task requires an application or scout connection';
  end if;
  new.status := 'waiting';
  new.submission := '';
  new.submitted_at := null;
  new.created_at := now();
  return new;
end;
$$;

create or replace function public.validate_evaluation_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
begin
  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id
       or new.company_id is distinct from old.company_id
       or new.student_id is distinct from old.student_id
       or new.internship_id is distinct from old.internship_id then
      raise exception 'validation: evaluation references are immutable';
    end if;
  end if;
  select company_id into v_company_id from public.internships where id = new.internship_id;
  if v_company_id is null or v_company_id is distinct from new.company_id then
    raise exception 'forbidden: evaluation internship must belong to company';
  end if;
  if not public.has_student_company_connection(new.student_id, new.company_id) then
    raise exception 'forbidden: evaluation requires an application or scout connection';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_evaluations_before_write on public.evaluations;
create trigger trg_evaluations_before_write
before insert or update on public.evaluations
for each row execute function public.validate_evaluation_write();

-- ---------------------------------------------------------------------------
-- 7. D6: conversations and messages
-- ---------------------------------------------------------------------------

-- Task 14 ①②: a conversation belongs to one listing of the company and requires an
-- application to it or an ACCEPTED scout for it (a pending scout is not enough).
create or replace function public.validate_conversation_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
begin
  if new.internship_id is null then
    raise exception 'validation: conversation requires an internship';
  end if;
  select company_id into v_company_id from public.internships where id = new.internship_id;
  if v_company_id is null or v_company_id is distinct from new.company_id then
    raise exception 'forbidden: conversation internship must belong to company';
  end if;
  if not public.has_messaging_connection(new.student_id, new.company_id, new.internship_id) then
    raise exception 'forbidden: conversation requires an application or accepted scout connection';
  end if;
  -- Link fields must point at this student's own application / accepted scout for the listing (#52).
  if new.application_id is not null and not exists (
    select 1 from public.applications a
    where a.id = new.application_id and a.student_id = new.student_id and a.internship_id = new.internship_id
  ) then
    new.application_id := null;
  end if;
  if new.scout_id is not null and not exists (
    select 1 from public.scouts s
    where s.id = new.scout_id and s.student_id = new.student_id and s.company_id = new.company_id
      and s.internship_id = new.internship_id and s.status = 'accepted'
  ) then
    new.scout_id := null;
  end if;
  if new.application_id is null then
    select a.id into new.application_id from public.applications a
     where a.student_id = new.student_id and a.internship_id = new.internship_id
     order by a.created_at desc limit 1;
  end if;
  if new.scout_id is null then
    select s.id into new.scout_id from public.scouts s
     where s.student_id = new.student_id and s.company_id = new.company_id
       and s.internship_id = new.internship_id and s.status = 'accepted'
     order by s.created_at desc limit 1;
  end if;
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.validate_message_insert()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_conv public.conversations%rowtype;
begin
  select * into v_conv from public.conversations where id = new.conversation_id;
  if not found then
    raise exception 'forbidden: conversation not found';
  end if;
  if new.sender_user_id is distinct from auth.uid() then
    raise exception 'forbidden: sender_user_id must match authenticated user';
  end if;
  if not (
    (new.sender_role = 'student' and v_conv.student_id = auth.uid())
    or (new.sender_role = 'company' and public.is_company_member(v_conv.company_id))
  ) then
    raise exception 'forbidden: sender is not authorized for this conversation';
  end if;
  -- Task 14 ①: messages only while an application or accepted scout connects the pair
  -- for this conversation's listing (legacy threads without a listing: any listing).
  if not public.has_messaging_connection(v_conv.student_id, v_conv.company_id, v_conv.internship_id) then
    raise exception 'forbidden: messaging requires an application or accepted scout connection';
  end if;
  new.read_at := null;
  new.created_at := now();
  return new;
end;
$$;

-- Only read_at may change, only from null to "now"; once set it stays.
create or replace function public.guard_message_update()
returns trigger
language plpgsql
as $$
begin
  if new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.sender_user_id is distinct from old.sender_user_id
     or new.sender_role is distinct from old.sender_role
     or new.body is distinct from old.body
     or new.created_at is distinct from old.created_at then
    raise exception 'forbidden: message content is immutable';
  end if;
  if old.read_at is not null then
    new.read_at := old.read_at;
  elsif new.read_at is not null then
    new.read_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_messages_before_update on public.messages;
create trigger trg_messages_before_update
before update on public.messages
for each row execute function public.guard_message_update();

revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

drop policy if exists messages_update_read on public.messages;
create policy messages_update_read on public.messages
for update to authenticated
using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (
        (sender_role = 'company' and c.student_id = auth.uid())
        or (sender_role = 'student' and public.is_company_member(c.company_id))
      )
  )
)
with check (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (
        (sender_role = 'company' and c.student_id = auth.uid())
        or (sender_role = 'student' and public.is_company_member(c.company_id))
      )
  )
);

-- Clients never insert/update conversations rows other than through the insert policy.
revoke update on public.conversations from authenticated;

-- D5: company-sent messages are signed with the company name.
create or replace function public.after_message_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conv public.conversations%rowtype;
  v_member record;
  v_sender_name text;
  v_title text;
  v_params jsonb;
begin
  select * into v_conv from public.conversations where id = new.conversation_id;
  update public.conversations set updated_at = now() where id = new.conversation_id;
  select title into v_title from public.internships where id = v_conv.internship_id;

  if new.sender_role = 'company' then
    select name into v_sender_name from public.companies where id = v_conv.company_id;
  else
    select full_name into v_sender_name from public.student_profiles where user_id = new.sender_user_id;
    if v_sender_name is null then
      select display_name into v_sender_name from public.profiles where id = new.sender_user_id;
    end if;
  end if;
  v_params := jsonb_build_object(
    'senderName', coalesce(v_sender_name, ''),
    'conversationId', v_conv.id::text,
    'internshipTitle', coalesce(v_title, '')
  );

  if new.sender_role = 'student' then
    for v_member in select user_id from public.company_members where company_id = v_conv.company_id loop
      insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
      values (
        v_member.user_id,
        'message',
        'notif.message_received',
        v_params,
        '/company/messages?thread=' || v_conv.id::text
      );
    end loop;
  else
    insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
    values (
      v_conv.student_id,
      'message',
      'notif.message_received',
      v_params,
      '/messages?thread=' || v_conv.id::text
    );
  end if;
  return new;
end;
$$;

-- Marks the other side's messages in a conversation as read, plus the caller's
-- unread message notifications for it. SECURITY INVOKER: RLS and column grants apply.
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  v_conv public.conversations%rowtype;
  v_other_role text;
begin
  if auth.uid() is null then
    raise exception 'unauthenticated';
  end if;
  select * into v_conv from public.conversations where id = p_conversation_id;
  if not found then
    raise exception 'forbidden: conversation not found';
  end if;
  if v_conv.student_id = auth.uid() then
    v_other_role := 'company';
  elsif public.is_company_member(v_conv.company_id) then
    v_other_role := 'student';
  else
    raise exception 'forbidden: not a party to this conversation';
  end if;

  update public.messages
     set read_at = now()
   where conversation_id = p_conversation_id
     and sender_role = v_other_role
     and read_at is null;

  update public.notifications
     set is_read = true
   where recipient_user_id = auth.uid()
     and kind = 'message'
     and is_read = false
     and link_path like '%thread=' || p_conversation_id::text;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Notifications: only is_read is client-updatable (content guard already exists)
-- ---------------------------------------------------------------------------

revoke insert, delete on public.notifications from authenticated;
revoke update on public.notifications from authenticated;
grant update (is_read) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- 9. D8: atomic child-row replacement RPCs (SECURITY INVOKER: RLS applies)
-- ---------------------------------------------------------------------------

create or replace function public.replace_student_skills(p_skills jsonb)
returns void
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'unauthenticated';
  end if;
  if public.current_user_role() is distinct from 'student' then
    raise exception 'forbidden: only students can replace student skills';
  end if;
  if p_skills is not null and jsonb_typeof(p_skills) <> 'array' then
    raise exception 'validation: p_skills must be a json array';
  end if;

  delete from public.student_skills where student_id = v_uid;

  insert into public.student_skills (student_id, skill_id, self_level, practice_months, note)
  select distinct on (x.skill_id)
         v_uid,
         x.skill_id,
         coalesce(x.self_level, 2),
         coalesce(x.practice_months, 0),
         coalesce(x.note, '')
    from jsonb_to_recordset(coalesce(p_skills, '[]'::jsonb))
         as x(skill_id uuid, self_level smallint, practice_months integer, note text)
   where x.skill_id is not null
   order by x.skill_id;
end;
$$;

create or replace function public.replace_internship_skills(p_internship_id uuid, p_skills jsonb)
returns void
language plpgsql
security invoker
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthenticated';
  end if;
  if not exists (
    select 1 from public.internships i
    where i.id = p_internship_id and public.is_company_member(i.company_id)
  ) then
    raise exception 'forbidden: internship does not belong to caller company';
  end if;
  if p_skills is not null and jsonb_typeof(p_skills) <> 'array' then
    raise exception 'validation: p_skills must be a json array';
  end if;

  delete from public.internship_skills where internship_id = p_internship_id;

  insert into public.internship_skills (internship_id, skill_id, importance, min_level)
  select distinct on (x.skill_id)
         p_internship_id,
         x.skill_id,
         coalesce(x.importance, 'required'),
         coalesce(x.min_level, 1)
    from jsonb_to_recordset(coalesce(p_skills, '[]'::jsonb))
         as x(skill_id uuid, importance text, min_level smallint)
   where x.skill_id is not null
   order by x.skill_id;
end;
$$;

create or replace function public.replace_project_skills(p_project_id uuid, p_skill_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthenticated';
  end if;
  if not exists (select 1 from public.projects p where p.id = p_project_id and p.student_id = auth.uid()) then
    raise exception 'forbidden: project does not belong to caller';
  end if;

  -- Keep rows (and their evidence notes) for skills that remain selected.
  delete from public.project_skills
   where project_id = p_project_id
     and not (skill_id = any(coalesce(p_skill_ids, '{}')));

  insert into public.project_skills (project_id, skill_id)
  select distinct p_project_id, sid
    from unnest(coalesce(p_skill_ids, '{}')) as sid
   where sid is not null
  on conflict (project_id, skill_id) do nothing;
end;
$$;

create or replace function public.replace_achievement_skills(p_achievement_id uuid, p_skill_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthenticated';
  end if;
  if not exists (select 1 from public.achievements a where a.id = p_achievement_id and a.student_id = auth.uid()) then
    raise exception 'forbidden: achievement does not belong to caller';
  end if;

  delete from public.achievement_skills
   where achievement_id = p_achievement_id
     and not (skill_id = any(coalesce(p_skill_ids, '{}')));

  insert into public.achievement_skills (achievement_id, skill_id)
  select distinct p_achievement_id, sid
    from unnest(coalesce(p_skill_ids, '{}')) as sid
   where sid is not null
  on conflict (achievement_id, skill_id) do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. Function EXECUTE privileges (#118)
--     Supabase grants EXECUTE on new public functions to anon/authenticated by
--     default; revoke it everywhere and re-grant only what clients or RLS need.
-- ---------------------------------------------------------------------------

-- Not needed by any client or policy (only used inside SECURITY DEFINER triggers).
revoke execute on function public.has_student_company_connection(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.has_messaging_connection(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.handle_auth_user_created() from public, anon, authenticated;

-- Used by RLS policies evaluated for authenticated users.
revoke execute on function public.current_user_role() from public, anon;
revoke execute on function public.is_company_member(uuid) from public, anon;
revoke execute on function public.can_view_student_portfolio(uuid) from public, anon;
revoke execute on function public.student_has_internship_history(uuid) from public, anon;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.is_company_member(uuid) to authenticated;
grant execute on function public.can_view_student_portfolio(uuid) to authenticated;
grant execute on function public.student_has_internship_history(uuid) to authenticated;

-- Used by a CHECK constraint (no data access); harmless but not a client API.
revoke execute on function public.is_valid_gallery_urls(text[]) from public, anon;
grant execute on function public.is_valid_gallery_urls(text[]) to authenticated;

-- Client RPCs: authenticated only.
revoke execute on function public.register_account_profile(text, text, text, text) from public, anon;
grant execute on function public.register_account_profile(text, text, text, text) to authenticated;
revoke execute on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
revoke execute on function public.replace_student_skills(jsonb) from public, anon;
grant execute on function public.replace_student_skills(jsonb) to authenticated;
revoke execute on function public.replace_internship_skills(uuid, jsonb) from public, anon;
grant execute on function public.replace_internship_skills(uuid, jsonb) to authenticated;
revoke execute on function public.replace_project_skills(uuid, uuid[]) from public, anon;
grant execute on function public.replace_project_skills(uuid, uuid[]) to authenticated;
revoke execute on function public.replace_achievement_skills(uuid, uuid[]) from public, anon;
grant execute on function public.replace_achievement_skills(uuid, uuid[]) to authenticated;

-- Trigger functions are never called directly by clients.
do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'public.set_updated_at()',
    'public.guard_profile_immutability()',
    'public.validate_application_insert()',
    'public.validate_application_update()',
    'public.after_application_change()',
    'public.validate_scout_insert()',
    'public.validate_scout_update()',
    'public.after_scout_insert()',
    'public.after_scout_update()',
    'public.validate_task_insert()',
    'public.validate_task_update()',
    'public.after_task_insert()',
    'public.validate_conversation_insert()',
    'public.validate_message_insert()',
    'public.after_message_insert()',
    'public.guard_notification_update()',
    'public.guard_message_update()',
    'public.guard_internship_delete()',
    'public.validate_evaluation_write()'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', v_fn);
  end loop;
end $$;
