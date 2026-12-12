-- MVP Phase 2 Schema: UUID ownership, canonical skills, student portfolios,
-- company listings, matching inputs, applications, scouts, messaging, tasks & evaluations.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 1. Core user profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('student', 'company')),
  display_name text not null check (char_length(trim(display_name)) > 0),
  preferred_language text not null default 'ja' check (preferred_language in ('ja', 'vi')),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function public.guard_profile_immutability()
returns trigger
language plpgsql
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'profile id is immutable';
  end if;
  if new.role is distinct from old.role then
    raise exception 'profile role is immutable';
  end if;
  return new;
end;
$$;

create trigger trg_profiles_immutable
before update on public.profiles
for each row execute function public.guard_profile_immutability();

-- 2. Canonical skill taxonomy
create table if not exists public.skills (
  id uuid primary key,
  slug text not null unique,
  category text not null check (category in ('frontend', 'backend', 'data', 'design', 'devops', 'testing', 'soft', 'language')),
  label_ja text not null,
  label_vi text not null,
  aliases text[] not null default '{}',
  created_at timestamptz not null default now()
);

insert into public.skills (id, slug, category, label_ja, label_vi, aliases) values
  ('00000000-0000-4000-8000-000000000101', 'html', 'frontend', 'HTML', 'HTML', array['html', 'html5']),
  ('00000000-0000-4000-8000-000000000102', 'css', 'frontend', 'CSS', 'CSS', array['css', 'css3', 'tailwind', 'scss']),
  ('00000000-0000-4000-8000-000000000103', 'javascript', 'frontend', 'JavaScript', 'JavaScript', array['javascript', 'js', 'es6']),
  ('00000000-0000-4000-8000-000000000104', 'typescript', 'frontend', 'TypeScript', 'TypeScript', array['typescript', 'ts']),
  ('00000000-0000-4000-8000-000000000105', 'react', 'frontend', 'React', 'React', array['react', 'reactjs', 'react.js']),
  ('00000000-0000-4000-8000-000000000106', 'nextjs', 'frontend', 'Next.js', 'Next.js', array['nextjs', 'next.js']),
  ('00000000-0000-4000-8000-000000000107', 'nodejs', 'backend', 'Node.js', 'Node.js', array['node', 'nodejs', 'node.js', 'express']),
  ('00000000-0000-4000-8000-000000000108', 'python', 'backend', 'Python', 'Python', array['python', 'py', 'fastapi', 'django']),
  ('00000000-0000-4000-8000-000000000109', 'java', 'backend', 'Java', 'Java', array['java']),
  ('00000000-0000-4000-8000-000000000110', 'spring-boot', 'backend', 'Spring Boot', 'Spring Boot', array['spring boot', 'springboot', 'spring']),
  ('00000000-0000-4000-8000-000000000111', 'sql', 'data', 'SQL・データベース', 'SQL & Cơ sở dữ liệu', array['sql', 'database', 'db', 'rdbms']),
  ('00000000-0000-4000-8000-000000000112', 'postgresql', 'data', 'PostgreSQL / Supabase', 'PostgreSQL / Supabase', array['postgresql', 'postgres', 'supabase']),
  ('00000000-0000-4000-8000-000000000113', 'mysql', 'data', 'MySQL', 'MySQL', array['mysql']),
  ('00000000-0000-4000-8000-000000000114', 'data-analysis', 'data', 'データ分析・可視化', 'Phân tích & trực quan hóa dữ liệu', array['data analysis', 'analytics', 'pandas', 'excel', 'bi', 'データ分析']),
  ('00000000-0000-4000-8000-000000000115', 'rest-api', 'backend', 'API設計', 'Thiết kế REST API', array['api', 'rest', 'rest api', 'restful']),
  ('00000000-0000-4000-8000-000000000116', 'git', 'devops', 'Git / GitHub', 'Git / GitHub', array['git', 'github', 'gitlab']),
  ('00000000-0000-4000-8000-000000000117', 'docker', 'devops', 'Docker', 'Docker', array['docker', 'container']),
  ('00000000-0000-4000-8000-000000000118', 'figma', 'design', 'Figma', 'Figma', array['figma']),
  ('00000000-0000-4000-8000-000000000119', 'ui-ux', 'design', 'UI/UX設計', 'Thiết kế UI/UX', array['ui', 'ux', 'ui/ux', 'ui設計', 'thiết kế ui']),
  ('00000000-0000-4000-8000-000000000120', 'software-testing', 'testing', 'ソフトウェアテスト・QA', 'Kiểm thử phần mềm / QA', array['testing', 'qa', 'software testing', 'test case', 'テスト']),
  ('00000000-0000-4000-8000-000000000121', 'playwright', 'testing', '自動テスト (E2E)', 'Kiểm thử tự động (E2E)', array['playwright', 'vitest', 'jest', 'cypress']),
  ('00000000-0000-4000-8000-000000000122', 'teamwork', 'soft', 'チームワーク', 'Làm việc nhóm', array['teamwork', 'team', 'チームワーク', 'làm việc nhóm']),
  ('00000000-0000-4000-8000-000000000123', 'communication', 'soft', '説明力・コミュニケーション', 'Trình bày & giao tiếp', array['communication', 'presentation', '説明力', 'giao tiếp']),
  ('00000000-0000-4000-8000-000000000124', 'japanese', 'language', '日本語コミュニケーション', 'Giao tiếp tiếng Nhật', array['japanese', 'jlpt', 'n2', 'n3', 'n1', '日本語']),
  ('00000000-0000-4000-8000-000000000125', 'english', 'language', '英語読解・コミュニケーション', 'Đọc hiểu & giao tiếp tiếng Anh', array['english', 'toeic', 'ielts', '英語']),
  ('00000000-0000-4000-8000-000000000126', 'it-fundamentals', 'testing', '基本的なIT知識', 'Kiến thức CNTT cơ bản', array['it fundamentals', '基本的なit知識', 'kiến thức cntt cơ bản'])
on conflict (id) do update set
  slug = excluded.slug,
  category = excluded.category,
  label_ja = excluded.label_ja,
  label_vi = excluded.label_vi,
  aliases = excluded.aliases;

-- 3. Student profiles & skills
create table if not exists public.student_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  full_name text not null,
  university text not null default '',
  major text not null default '',
  academic_year text not null default '',
  career_goal text not null default '',
  bio text not null default '',
  desired_roles text[] not null default '{}',
  desired_industries text[] not null default '{}',
  preferred_locations text[] not null default '{}',
  preferred_work_modes text[] not null default '{}',
  available_from date,
  duration_preference text not null default '' check (duration_preference in ('', '1-2months', '3months', '6months+', 'flexible')),
  weekly_hours integer check (weekly_hours is null or (weekly_hours between 1 and 60)),
  schedule_notes text not null default '',
  portfolio_visibility text not null default 'companies' check (portfolio_visibility in ('private', 'companies', 'public')),
  template_used text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_student_profiles_updated_at
before update on public.student_profiles
for each row execute function public.set_updated_at();

create table if not exists public.student_skills (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(user_id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete restrict,
  self_level smallint not null default 2 check (self_level between 1 and 5),
  practice_months integer not null default 0 check (practice_months between 0 and 240),
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (student_id, skill_id)
);

-- 4. Student projects & achievements (skill evidence)
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(user_id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  summary text not null default '',
  description text not null check (char_length(trim(description)) > 0),
  role text not null check (char_length(trim(role)) > 0),
  team_size integer not null default 1 check (team_size between 1 and 100),
  period_label text not null default '',
  personal_contribution text not null default '',
  impact_or_outcome text not null default '',
  github_url text not null default '',
  demo_url text not null default '',
  video_url text not null default '',
  cover_image_url text not null default '',
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_projects_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create table if not exists public.project_skills (
  project_id uuid not null references public.projects(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete restrict,
  evidence_note text not null default '',
  primary key (project_id, skill_id)
);

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(user_id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  category text not null default 'award' check (category in ('award', 'certification', 'hackathon', 'coursework', 'activity')),
  issuer text not null default '',
  achieved_at text not null default '',
  description text not null default '',
  evidence_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_achievements_updated_at
before update on public.achievements
for each row execute function public.set_updated_at();

create table if not exists public.achievement_skills (
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete restrict,
  primary key (achievement_id, skill_id)
);

-- 5. Companies, private contact details, and membership
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  industry text not null default '',
  size_band text not null default '',
  location text not null default '',
  website_url text not null default '',
  description text not null default '',
  work_environment text not null default '',
  culture_tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_companies_updated_at
before update on public.companies
for each row execute function public.set_updated_at();

create table if not exists public.company_contacts (
  company_id uuid primary key references public.companies(id) on delete cascade,
  contact_person text not null default '',
  contact_email text not null default '',
  updated_at timestamptz not null default now()
);

create trigger trg_company_contacts_updated_at
before update on public.company_contacts
for each row execute function public.set_updated_at();

create table if not exists public.company_members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null check (member_role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

-- 6. Standardized internship listings & bookmarks
create table if not exists public.internships (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  industry text not null default '',
  description text not null check (char_length(trim(description)) > 0),
  responsibilities text not null default '',
  evaluation_criteria text not null default '',
  experience_requirement text not null default 'none' check (experience_requirement in ('none', 'coursework', 'project', 'prior_intern')),
  work_mode text not null default 'hybrid' check (work_mode in ('online', 'offline', 'hybrid')),
  location text not null default '',
  duration text not null default '3months' check (duration in ('1-2months', '3months', '6months+', 'flexible')),
  weekly_hours_min integer check (weekly_hours_min is null or (weekly_hours_min between 1 and 60)),
  weekly_hours_max integer check (weekly_hours_max is null or (weekly_hours_max between 1 and 60)),
  schedule_notes text not null default '',
  benefits text not null default '',
  allowance_info text not null default '',
  application_deadline date,
  presentation_date timestamptz,
  presentation_location text not null default '',
  status text not null default 'published' check (status in ('draft', 'published', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_internships_updated_at
before update on public.internships
for each row execute function public.set_updated_at();

create table if not exists public.internship_skills (
  internship_id uuid not null references public.internships(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete restrict,
  importance text not null check (importance in ('required', 'preferred')),
  min_level smallint not null default 1 check (min_level between 1 and 5),
  primary key (internship_id, skill_id)
);

create table if not exists public.saved_internships (
  student_id uuid not null references public.student_profiles(user_id) on delete cascade,
  internship_id uuid not null references public.internships(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, internship_id)
);

-- 7. Applications & scouts
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(user_id) on delete cascade,
  internship_id uuid not null references public.internships(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  selected_project_ids uuid[] not null default '{}',
  cover_message text not null check (char_length(trim(cover_message)) > 0),
  status text not null default 'submitted' check (status in ('submitted', 'reviewing', 'interview', 'accepted', 'rejected', 'withdrawn')),
  interview_at timestamptz,
  interview_location text not null default '',
  next_step_note text not null default '',
  company_feedback text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, internship_id)
);

create trigger trg_applications_updated_at
before update on public.applications
for each row execute function public.set_updated_at();

create table if not exists public.scouts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  student_id uuid not null references public.student_profiles(user_id) on delete cascade,
  internship_id uuid not null references public.internships(id) on delete cascade,
  selection_reason text not null default '',
  message text not null check (char_length(trim(message)) > 0),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_scouts_updated_at
before update on public.scouts
for each row execute function public.set_updated_at();

-- 8. Direct messaging & notifications
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(user_id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  application_id uuid references public.applications(id) on delete set null,
  scout_id uuid references public.scouts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, company_id)
);

create trigger trg_conversations_updated_at
before update on public.conversations
for each row execute function public.set_updated_at();

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_user_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('student', 'company')),
  body text not null check (char_length(trim(body)) > 0),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('message', 'scout', 'application', 'application_status', 'task')),
  title_key text not null,
  params jsonb not null default '{}'::jsonb,
  link_path text not null default '/',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 9. Practical tasks & company-private evaluations
create table if not exists public.practical_tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  student_id uuid not null references public.student_profiles(user_id) on delete cascade,
  internship_id uuid not null references public.internships(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text not null check (char_length(trim(description)) > 0),
  resource_url text not null default '',
  submission text not null default '',
  status text not null default 'waiting' check (status in ('waiting', 'submitted')),
  feedback text not null default '',
  created_at timestamptz not null default now(),
  submitted_at timestamptz
);

create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  student_id uuid not null references public.student_profiles(user_id) on delete cascade,
  internship_id uuid not null references public.internships(id) on delete cascade,
  practical_skill smallint not null check (practical_skill between 1 and 5),
  problem_solving smallint not null check (problem_solving between 1 and 5),
  learning_drive smallint not null check (learning_drive between 1 and 5),
  communication smallint not null check (communication between 1 and 5),
  comment text not null default '',
  updated_at timestamptz not null default now(),
  unique (company_id, student_id, internship_id)
);

-- Indexes for common read paths
create index if not exists idx_student_skills_student on public.student_skills(student_id);
create index if not exists idx_projects_student on public.projects(student_id);
create index if not exists idx_achievements_student on public.achievements(student_id);
create index if not exists idx_internships_status_company on public.internships(status, company_id);
create index if not exists idx_applications_student on public.applications(student_id);
create index if not exists idx_applications_company on public.applications(company_id);
create index if not exists idx_scouts_student on public.scouts(student_id);
create index if not exists idx_scouts_company on public.scouts(company_id);
create index if not exists idx_messages_conversation_created on public.messages(conversation_id, created_at);
create index if not exists idx_notifications_recipient_created on public.notifications(recipient_user_id, created_at desc);

-- Helper & provisioning functions
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_company_member(target_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from public.company_members
    where company_id = target_company_id and user_id = auth.uid()
  );
$$;

create or replace function public.has_student_company_connection(target_student_id uuid, target_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.applications
    where student_id = target_student_id and company_id = target_company_id
  ) or exists (
    select 1 from public.scouts
    where student_id = target_student_id and company_id = target_company_id
  );
$$;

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
        or exists (
          select 1 from public.scouts s
          where s.student_id = sp.user_id and public.is_company_member(s.company_id)
        )
      )
  );
$$;

-- Controlled account provisioning RPC (idempotent, cannot switch existing role)
create or replace function public.register_account_profile(
  p_role text,
  p_display_name text,
  p_language text default 'ja',
  p_company_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_existing_role text;
  v_clean_name text := nullif(trim(coalesce(p_display_name, '')), '');
  v_lang text := case when p_language = 'vi' then 'vi' else 'ja' end;
  v_company_id uuid;
begin
  if v_uid is null then
    raise exception 'unauthenticated';
  end if;
  if p_role not in ('student', 'company') then
    raise exception 'invalid role';
  end if;
  if v_clean_name is null then
    v_clean_name := 'User';
  end if;

  select role into v_existing_role from public.profiles where id = v_uid;
  if v_existing_role is not null then
    return jsonb_build_object('id', v_uid, 'role', v_existing_role, 'already_exists', true);
  end if;

  insert into public.profiles (id, role, display_name, preferred_language, onboarding_completed)
  values (v_uid, p_role, v_clean_name, v_lang, false);

  if p_role = 'student' then
    insert into public.student_profiles (user_id, full_name)
    values (v_uid, v_clean_name)
    on conflict (user_id) do nothing;
  else
    insert into public.companies (name)
    values (coalesce(nullif(trim(coalesce(p_company_name, '')), ''), v_clean_name))
    returning id into v_company_id;

    insert into public.company_contacts (company_id, contact_person)
    values (v_company_id, v_clean_name);

    insert into public.company_members (company_id, user_id, member_role)
    values (v_company_id, v_uid, 'owner');
  end if;

  return jsonb_build_object('id', v_uid, 'role', p_role, 'already_exists', false);
end;
$$;

-- Auto-create profile when Supabase Auth signs up with metadata
create or replace function public.handle_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_role text := coalesce(new.raw_user_meta_data->>'role', 'student');
  v_name text := coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(coalesce(new.email, 'user@local'), '@', 1));
  v_lang text := case when new.raw_user_meta_data->>'preferred_language' = 'vi' then 'vi' else 'ja' end;
  v_company_name text := nullif(trim(coalesce(new.raw_user_meta_data->>'company_name', '')), '');
  v_company_id uuid;
begin
  if v_role not in ('student', 'company') then
    v_role := 'student';
  end if;
  if exists (select 1 from public.profiles where id = new.id) then
    return new;
  end if;

  insert into public.profiles (id, role, display_name, preferred_language, onboarding_completed)
  values (new.id, v_role, v_name, v_lang, false);

  if v_role = 'student' then
    insert into public.student_profiles (user_id, full_name)
    values (new.id, v_name);
  else
    insert into public.companies (name)
    values (coalesce(v_company_name, v_name))
    returning id into v_company_id;

    insert into public.company_contacts (company_id, contact_person, contact_email)
    values (v_company_id, v_name, coalesce(new.email, ''));

    insert into public.company_members (company_id, user_id, member_role)
    values (v_company_id, new.id, 'owner');
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_auth_user_created();

-- Domain integrity & state-machine triggers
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
    raise exception 'internship not found';
  end if;
  if v_internship.status <> 'published' then
    raise exception 'internship is not published';
  end if;
  new.company_id := v_internship.company_id;
  new.status := 'submitted';
  new.interview_at := null;
  new.interview_location := '';
  new.next_step_note := '';
  new.company_feedback := '';

  select exists (
    select 1 from unnest(coalesce(new.selected_project_ids, '{}')) pid
    where not exists (
      select 1 from public.projects p where p.id = pid and p.student_id = new.student_id
    )
  ) into v_bad_project;
  if v_bad_project then
    raise exception 'selected projects must belong to student';
  end if;
  return new;
end;
$$;

create trigger trg_applications_before_insert
before insert on public.applications
for each row execute function public.validate_application_insert();

create or replace function public.validate_application_update()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_is_student boolean := auth.uid() = old.student_id;
  v_is_company boolean := public.is_company_member(old.company_id);
begin
  if new.id is distinct from old.id
     or new.student_id is distinct from old.student_id
     or new.internship_id is distinct from old.internship_id
     or new.company_id is distinct from old.company_id
     or new.created_at is distinct from old.created_at then
    raise exception 'application references are immutable';
  end if;

  if v_is_student and not v_is_company then
    if new.cover_message is distinct from old.cover_message
       or new.selected_project_ids is distinct from old.selected_project_ids
       or new.interview_at is distinct from old.interview_at
       or new.interview_location is distinct from old.interview_location
       or new.next_step_note is distinct from old.next_step_note
       or new.company_feedback is distinct from old.company_feedback then
      raise exception 'student cannot modify company or immutable fields';
    end if;
    if old.status not in ('submitted', 'reviewing', 'interview') or new.status <> 'withdrawn' then
      raise exception 'invalid student transition from % to %', old.status, new.status;
    end if;
    return new;
  elsif v_is_company then
    if new.cover_message is distinct from old.cover_message
       or new.selected_project_ids is distinct from old.selected_project_ids then
      raise exception 'company cannot modify student cover letter or projects';
    end if;
    if old.status in ('accepted', 'rejected', 'withdrawn') then
      raise exception 'terminal application status % cannot change', old.status;
    end if;
    if old.status = 'submitted' and new.status not in ('submitted', 'reviewing', 'interview', 'accepted', 'rejected') then
      raise exception 'invalid company transition from % to %', old.status, new.status;
    elsif old.status = 'reviewing' and new.status not in ('reviewing', 'interview', 'accepted', 'rejected') then
      raise exception 'invalid company transition from % to %', old.status, new.status;
    elsif old.status = 'interview' and new.status not in ('interview', 'accepted', 'rejected') then
      raise exception 'invalid company transition from % to %', old.status, new.status;
    end if;
    return new;
  end if;

  raise exception 'forbidden application update';
end;
$$;

create trigger trg_applications_before_update
before update on public.applications
for each row execute function public.validate_application_update();

create or replace function public.after_application_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member record;
  v_title text;
begin
  select title into v_title from public.internships where id = new.internship_id;

  insert into public.conversations (student_id, company_id, application_id)
  values (new.student_id, new.company_id, new.id)
  on conflict (student_id, company_id) do update
    set application_id = coalesce(public.conversations.application_id, excluded.application_id),
        updated_at = now();

  if tg_op = 'INSERT' then
    for v_member in select user_id from public.company_members where company_id = new.company_id loop
      insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
      values (
        v_member.user_id,
        'application',
        'notif.application_received',
        jsonb_build_object('internshipTitle', coalesce(v_title, '')),
        '/company/applications'
      );
    end loop;
  elsif tg_op = 'UPDATE' and (new.status is distinct from old.status or new.interview_at is distinct from old.interview_at) then
    insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
    values (
      new.student_id,
      'application_status',
      'notif.application_status_changed',
      jsonb_build_object('status', new.status, 'internshipTitle', coalesce(v_title, '')),
      '/applications'
    );
  end if;
  return new;
end;
$$;

create trigger trg_applications_after_change
after insert or update on public.applications
for each row execute function public.after_application_change();

create or replace function public.validate_scout_insert()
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
    raise exception 'scout internship must belong to company';
  end if;
  new.status := 'pending';
  return new;
end;
$$;

create trigger trg_scouts_before_insert
before insert on public.scouts
for each row execute function public.validate_scout_insert();

create or replace function public.validate_scout_update()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.id is distinct from old.id
     or new.company_id is distinct from old.company_id
     or new.student_id is distinct from old.student_id
     or new.internship_id is distinct from old.internship_id
     or new.selection_reason is distinct from old.selection_reason
     or new.message is distinct from old.message
     or new.created_at is distinct from old.created_at then
    raise exception 'scout fields are immutable';
  end if;
  if auth.uid() is distinct from old.student_id then
    raise exception 'only recipient student may reply to scout';
  end if;
  if old.status <> 'pending' or new.status not in ('accepted', 'declined') then
    raise exception 'invalid scout status transition from % to %', old.status, new.status;
  end if;
  return new;
end;
$$;

create trigger trg_scouts_before_update
before update on public.scouts
for each row execute function public.validate_scout_update();

create or replace function public.after_scout_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_name text;
begin
  select name into v_company_name from public.companies where id = new.company_id;

  insert into public.conversations (student_id, company_id, scout_id)
  values (new.student_id, new.company_id, new.id)
  on conflict (student_id, company_id) do update
    set scout_id = coalesce(public.conversations.scout_id, excluded.scout_id),
        updated_at = now();

  insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
  values (
    new.student_id,
    'scout',
    'notif.scout_received',
    jsonb_build_object('companyName', coalesce(v_company_name, '')),
    '/invitations/' || new.id::text
  );
  return new;
end;
$$;

create trigger trg_scouts_after_insert
after insert on public.scouts
for each row execute function public.after_scout_insert();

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
    raise exception 'task internship must belong to company';
  end if;
  new.status := 'waiting';
  new.submission := '';
  new.submitted_at := null;
  return new;
end;
$$;

create trigger trg_tasks_before_insert
before insert on public.practical_tasks
for each row execute function public.validate_task_insert();

create or replace function public.validate_task_update()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_is_student boolean := auth.uid() = old.student_id;
  v_is_company boolean := public.is_company_member(old.company_id);
begin
  if new.id is distinct from old.id
     or new.company_id is distinct from old.company_id
     or new.student_id is distinct from old.student_id
     or new.internship_id is distinct from old.internship_id
     or new.created_at is distinct from old.created_at then
    raise exception 'task references are immutable';
  end if;
  if v_is_student and not v_is_company then
    if new.title is distinct from old.title
       or new.description is distinct from old.description
       or new.resource_url is distinct from old.resource_url
       or new.feedback is distinct from old.feedback then
      raise exception 'student cannot modify prompt or feedback';
    end if;
    if char_length(trim(coalesce(new.submission, ''))) = 0 then
      raise exception 'submission cannot be empty';
    end if;
    new.status := 'submitted';
    new.submitted_at := now();
    return new;
  elsif v_is_company then
    if new.submission is distinct from old.submission
       or new.status is distinct from old.status
       or new.submitted_at is distinct from old.submitted_at then
      raise exception 'company cannot modify student submission';
    end if;
    return new;
  end if;
  raise exception 'forbidden task update';
end;
$$;

create trigger trg_tasks_before_update
before update on public.practical_tasks
for each row execute function public.validate_task_update();

create or replace function public.after_task_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
  values (
    new.student_id,
    'task',
    'notif.task_received',
    jsonb_build_object('taskTitle', new.title),
    '/tasks?id=' || new.id::text
  );
  return new;
end;
$$;

create trigger trg_tasks_after_insert
after insert on public.practical_tasks
for each row execute function public.after_task_insert();

create or replace function public.validate_conversation_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_student_company_connection(new.student_id, new.company_id) then
    raise exception 'conversation requires an application or scout connection';
  end if;
  return new;
end;
$$;

create trigger trg_conversations_before_insert
before insert on public.conversations
for each row execute function public.validate_conversation_insert();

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
    raise exception 'conversation not found';
  end if;
  if new.sender_user_id is distinct from auth.uid() then
    raise exception 'sender_user_id must match authenticated user';
  end if;
  if new.sender_role = 'student' and v_conv.student_id = auth.uid() then
    return new;
  elsif new.sender_role = 'company' and public.is_company_member(v_conv.company_id) then
    return new;
  end if;
  raise exception 'sender is not authorized for this conversation';
end;
$$;

create trigger trg_messages_before_insert
before insert on public.messages
for each row execute function public.validate_message_insert();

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
begin
  select * into v_conv from public.conversations where id = new.conversation_id;
  update public.conversations set updated_at = now() where id = new.conversation_id;
  select display_name into v_sender_name from public.profiles where id = new.sender_user_id;

  if new.sender_role = 'student' then
    for v_member in select user_id from public.company_members where company_id = v_conv.company_id loop
      insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
      values (
        v_member.user_id,
        'message',
        'notif.message_received',
        jsonb_build_object('senderName', coalesce(v_sender_name, '')),
        '/company/messages?thread=' || v_conv.id::text
      );
    end loop;
  else
    insert into public.notifications (recipient_user_id, kind, title_key, params, link_path)
    values (
      v_conv.student_id,
      'message',
      'notif.message_received',
      jsonb_build_object('senderName', coalesce(v_sender_name, '')),
      '/messages?thread=' || v_conv.id::text
    );
  end if;
  return new;
end;
$$;

create trigger trg_messages_after_insert
after insert on public.messages
for each row execute function public.after_message_insert();

create or replace function public.guard_notification_update()
returns trigger
language plpgsql
as $$
begin
  if new.id is distinct from old.id
     or new.recipient_user_id is distinct from old.recipient_user_id
     or new.kind is distinct from old.kind
     or new.title_key is distinct from old.title_key
     or new.params is distinct from old.params
     or new.link_path is distinct from old.link_path
     or new.created_at is distinct from old.created_at then
    raise exception 'notification content is immutable';
  end if;
  return new;
end;
$$;

create trigger trg_notifications_before_update
before update on public.notifications
for each row execute function public.guard_notification_update();
