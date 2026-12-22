-- Interview 2 MVP revision policy (MVP修正方針, 2nd solution interview summary), 2026-12-22.
-- Tasks 05–08 and 12–14; docs/DEVELOPMENT_LOG.md ISSUE-031 to ISSUE-034, DEC-009 and DEC-010.
-- Apply after 20261213000100_phase2_spec_fields.sql. Safe to re-run.
--
-- Additive only: every new column has a default and existing rows satisfy every new check, so
-- the frontend that is already deployed keeps working. Apply this migration BEFORE deploying a
-- frontend that writes the new columns.
--
--   F1 ②  skills: categories 'mobile' and 'general', soft skills and specialised hard skills;
--          it-fundamentals moves from 'testing' to 'general'; playwright's Japanese label uses
--          full-width parentheses (自動テスト（E2E）)
--   F1 ③  student_profiles.desired_salary_*        optional desired pay (a condition only;
--                                                   the Task 09 score is unchanged)
--   F1 ⑤  projects.attachments                     up to 5 {title, url} links to files
--   F2 ①② companies.products, business_content,    public company information; the personal
--          mentor_system, selection_steps,          contact person and email stay gated
--          contact_method                           (DEC-008, DEC-010 first option)
--   F2 ③④ internships.salary_*                     pay as its own listing field (filterable)
--   F4 ⑤  scouts.response_message                  optional reply text sent with 承諾 / 辞退
--   Task ①② practical_tasks.due_at, evaluation_criteria, submission_url
--
-- Grants are table-level (20261209000200), so the new columns need no extra grant. Existing RLS
-- policies and the BEFORE UPDATE triggers keep limiting who may change each row.
--
-- A CHECK constraint also passes when its expression is NULL, so every check below is written to
-- return true or false only (explicit "is not null", and NOT EXISTS instead of bool_and).

-- ---------------------------------------------------------------------------
-- 1. F1 ②: skill catalog
-- ---------------------------------------------------------------------------
alter table public.skills drop constraint if exists skills_category_check;
alter table public.skills add constraint skills_category_check
  check (category in ('frontend', 'backend', 'mobile', 'data', 'design', 'devops', 'testing', 'general', 'soft', 'language'));

insert into public.skills (id, slug, category, label_ja, label_vi, aliases) values
  ('00000000-0000-4000-8000-000000000126', 'it-fundamentals', 'general', '基本的なIT知識', 'Kiến thức CNTT cơ bản', array['it fundamentals', '基本的なit知識', 'kiến thức cntt cơ bản', 'it基礎']),
  ('00000000-0000-4000-8000-000000000127', 'vuejs', 'frontend', 'Vue.js', 'Vue.js', array['vue', 'vuejs', 'vue.js', 'nuxt']),
  ('00000000-0000-4000-8000-000000000128', 'angular', 'frontend', 'Angular', 'Angular', array['angular']),
  ('00000000-0000-4000-8000-000000000129', 'php', 'backend', 'PHP / Laravel', 'PHP / Laravel', array['php', 'laravel']),
  ('00000000-0000-4000-8000-000000000130', 'csharp', 'backend', 'C# / .NET', 'C# / .NET', array['c#', 'csharp', '.net', 'dotnet', 'asp.net']),
  ('00000000-0000-4000-8000-000000000131', 'go', 'backend', 'Go', 'Go', array['go', 'golang']),
  ('00000000-0000-4000-8000-000000000132', 'c-cpp', 'backend', 'C / C++', 'C / C++', array['c++', 'cpp', 'c/c++', '組み込み', 'lập trình nhúng']),
  ('00000000-0000-4000-8000-000000000133', 'flutter', 'mobile', 'Flutter / Dart', 'Flutter / Dart', array['flutter', 'dart']),
  ('00000000-0000-4000-8000-000000000134', 'react-native', 'mobile', 'React Native', 'React Native', array['react native', 'react-native', 'expo']),
  ('00000000-0000-4000-8000-000000000135', 'android', 'mobile', 'Android（Kotlin）', 'Android (Kotlin)', array['android', 'kotlin']),
  ('00000000-0000-4000-8000-000000000136', 'ios', 'mobile', 'iOS（Swift）', 'iOS (Swift)', array['ios', 'swift', 'swiftui']),
  ('00000000-0000-4000-8000-000000000137', 'machine-learning', 'data', '機械学習・AI', 'Học máy & AI', array['machine learning', 'ml', 'tensorflow', 'pytorch', 'scikit-learn', '機械学習', 'học máy']),
  ('00000000-0000-4000-8000-000000000138', 'nosql', 'data', 'NoSQL（MongoDB・Firebase）', 'NoSQL (MongoDB, Firebase)', array['nosql', 'mongodb', 'firebase', 'firestore']),
  ('00000000-0000-4000-8000-000000000139', 'graphic-design', 'design', 'グラフィックデザイン', 'Thiết kế đồ họa', array['graphic design', 'photoshop', 'illustrator', 'canva', 'thiết kế đồ họa']),
  ('00000000-0000-4000-8000-000000000140', 'aws', 'devops', 'AWS', 'AWS', array['aws', 'amazon web services', 'ec2', 's3']),
  ('00000000-0000-4000-8000-000000000141', 'linux', 'devops', 'Linux・コマンドライン', 'Linux & dòng lệnh', array['linux', 'ubuntu', 'bash', 'shell', 'command line']),
  ('00000000-0000-4000-8000-000000000142', 'ci-cd', 'devops', 'CI/CD（GitHub Actions など）', 'CI/CD (GitHub Actions…)', array['ci/cd', 'github actions', 'jenkins', 'gitlab ci']),
  ('00000000-0000-4000-8000-000000000143', 'network-basics', 'general', 'ネットワーク基礎', 'Mạng máy tính cơ bản', array['network', 'networking', 'tcp/ip', 'ネットワーク', 'mạng máy tính']),
  ('00000000-0000-4000-8000-000000000144', 'security-basics', 'general', '情報セキュリティ基礎', 'An toàn thông tin cơ bản', array['security', 'owasp', 'セキュリティ', 'bảo mật']),
  ('00000000-0000-4000-8000-000000000145', 'algorithms', 'general', 'アルゴリズム・データ構造', 'Thuật toán & cấu trúc dữ liệu', array['algorithm', 'algorithms', 'data structures', 'アルゴリズム', 'thuật toán']),
  ('00000000-0000-4000-8000-000000000146', 'problem-solving', 'soft', '問題解決力', 'Giải quyết vấn đề', array['problem solving', '問題解決', 'giải quyết vấn đề']),
  ('00000000-0000-4000-8000-000000000147', 'proactiveness', 'soft', '主体性・積極性', 'Tính chủ động', array['proactive', 'initiative', '主体性', 'chủ động']),
  ('00000000-0000-4000-8000-000000000148', 'logical-thinking', 'soft', '論理的思考力', 'Tư duy logic', array['logical thinking', '論理的思考', 'tư duy logic']),
  ('00000000-0000-4000-8000-000000000149', 'horenso', 'soft', '報連相（報告・連絡・相談）', 'Báo cáo, liên lạc, trao đổi (Hō-Ren-Sō)', array['horenso', 'ho-ren-so', '報連相', 'báo cáo']),
  ('00000000-0000-4000-8000-000000000150', 'leadership', 'soft', 'リーダーシップ', 'Khả năng lãnh đạo', array['leadership', 'リーダーシップ', 'lãnh đạo']),
  ('00000000-0000-4000-8000-000000000151', 'time-management', 'soft', 'スケジュール・時間管理', 'Quản lý thời gian', array['time management', '時間管理', 'quản lý thời gian']),
  ('00000000-0000-4000-8000-000000000152', 'business-manners', 'soft', 'ビジネスマナー', 'Tác phong làm việc chuyên nghiệp', array['business manners', 'ビジネスマナー', 'tác phong']),
  ('00000000-0000-4000-8000-000000000153', 'learning-agility', 'soft', '学習意欲・キャッチアップ力', 'Tinh thần học hỏi', array['learning', 'self-learning', '学習意欲', 'học hỏi']),
  ('00000000-0000-4000-8000-000000000121', 'playwright', 'testing', '自動テスト（E2E）', 'Kiểm thử tự động (E2E)', array['playwright', 'vitest', 'jest', 'cypress'])
on conflict (id) do update set
  slug = excluded.slug,
  category = excluded.category,
  label_ja = excluded.label_ja,
  label_vi = excluded.label_vi,
  aliases = excluded.aliases;

-- ---------------------------------------------------------------------------
-- 2. F1 ③: desired pay (optional; null = not entered)
-- ---------------------------------------------------------------------------
alter table public.student_profiles
  add column if not exists desired_salary_min integer,
  add column if not exists desired_salary_unit text not null default 'monthly',
  add column if not exists desired_salary_currency text not null default 'VND';

alter table public.student_profiles drop constraint if exists student_profiles_desired_salary_check;
alter table public.student_profiles add constraint student_profiles_desired_salary_check
  check (
    desired_salary_unit in ('hourly', 'daily', 'monthly')
    and desired_salary_currency in ('VND', 'JPY')
    and (desired_salary_min is null or desired_salary_min between 1 and 1000000000)
  );

-- ---------------------------------------------------------------------------
-- 3. F2 ③④: pay as its own listing field
-- ---------------------------------------------------------------------------
alter table public.internships
  add column if not exists salary_type text not null default 'undisclosed',
  add column if not exists salary_min integer,
  add column if not exists salary_max integer,
  add column if not exists salary_currency text not null default 'VND';

alter table public.internships drop constraint if exists internships_salary_check;
alter table public.internships add constraint internships_salary_check
  check (
    salary_type in ('undisclosed', 'unpaid', 'hourly', 'daily', 'monthly', 'fixed')
    and salary_currency in ('VND', 'JPY')
    and (
      (salary_type in ('undisclosed', 'unpaid') and salary_min is null and salary_max is null)
      or (
        salary_type in ('hourly', 'daily', 'monthly', 'fixed')
        and salary_min is not null
        and salary_min between 1 and 1000000000
        and (salary_max is null or (salary_max >= salary_min and salary_max <= 1000000000))
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 4. F2 ①②: public company information
-- ---------------------------------------------------------------------------
alter table public.companies
  add column if not exists products text not null default '',
  add column if not exists business_content text not null default '',
  add column if not exists mentor_system text not null default '',
  add column if not exists selection_steps text[] not null default '{}',
  add column if not exists contact_method text not null default '';

create or replace function public.is_valid_selection_steps(p_steps text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_steps is not null
    and cardinality(p_steps) <= 8
    and not exists (
      select 1 from unnest(p_steps) as s
      where s is null or char_length(btrim(s)) not between 1 and 80
    );
$$;

alter table public.companies drop constraint if exists companies_profile_text_length_check;
alter table public.companies add constraint companies_profile_text_length_check
  check (
    char_length(products) <= 1500
    and char_length(business_content) <= 1500
    and char_length(mentor_system) <= 1000
    and char_length(contact_method) <= 500
  );

alter table public.companies drop constraint if exists companies_selection_steps_check;
alter table public.companies add constraint companies_selection_steps_check
  check (public.is_valid_selection_steps(selection_steps));

-- ---------------------------------------------------------------------------
-- 5. F1 ⑤: project attachments (links to files; no Storage bucket)
-- ---------------------------------------------------------------------------
alter table public.projects
  add column if not exists attachments jsonb not null default '[]'::jsonb;

create or replace function public.is_valid_project_attachments(p_items jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  -- CASE keeps jsonb_array_length / jsonb_array_elements away from a non-array value.
  select case
    when p_items is null or jsonb_typeof(p_items) <> 'array' then false
    else jsonb_array_length(p_items) <= 5
      and not exists (
        select 1 from jsonb_array_elements(p_items) as item
        where not coalesce(
          jsonb_typeof(item) = 'object'
          and jsonb_typeof(item -> 'title') = 'string'
          and jsonb_typeof(item -> 'url') = 'string'
          and char_length(btrim(item ->> 'title')) between 1 and 100
          and char_length(item ->> 'url') <= 2000
          and (item ->> 'url') ~* '^https?://[^[:space:]]+$',
          false
        )
      )
  end;
$$;

alter table public.projects drop constraint if exists projects_attachments_check;
alter table public.projects add constraint projects_attachments_check
  check (public.is_valid_project_attachments(attachments));

-- ---------------------------------------------------------------------------
-- 6. F4 ⑤: reply text for a scout
-- ---------------------------------------------------------------------------
-- validate_scout_update already allows an update only for the recipient student and only for
-- the pending -> accepted/declined transition, so the reply is written once, with the answer.
alter table public.scouts
  add column if not exists response_message text not null default '';

alter table public.scouts drop constraint if exists scouts_response_message_check;
alter table public.scouts add constraint scouts_response_message_check
  check (char_length(response_message) <= 1000);

-- ---------------------------------------------------------------------------
-- 7. Practical tasks ①②: deadline, evaluation criteria, deliverable link
-- ---------------------------------------------------------------------------
alter table public.practical_tasks
  add column if not exists due_at timestamptz,
  add column if not exists evaluation_criteria text not null default '',
  add column if not exists submission_url text not null default '';

alter table public.practical_tasks drop constraint if exists practical_tasks_evaluation_criteria_length_check;
alter table public.practical_tasks add constraint practical_tasks_evaluation_criteria_length_check
  check (char_length(evaluation_criteria) <= 1000);

alter table public.practical_tasks drop constraint if exists practical_tasks_submission_url_check;
alter table public.practical_tasks add constraint practical_tasks_submission_url_check
  check (submission_url = '' or (char_length(submission_url) <= 2000 and submission_url ~* '^https?://[^[:space:]]+$'));

-- Latest version from 20261212000100_phase2_hardening.sql, plus: a deadline must be in the
-- future, and the deliverable link starts empty.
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
  if new.due_at is not null and new.due_at <= now() then
    raise exception 'validation: task due date must be in the future';
  end if;
  new.status := 'waiting';
  new.submission := '';
  new.submission_url := '';
  new.submitted_at := null;
  new.created_at := now();
  return new;
end;
$$;

-- Version from 20261209000100_phase2_schema.sql, plus the new columns:
-- - the student cannot change the deadline or the criteria, and cannot submit after the deadline;
-- - a submission needs a text or a deliverable link;
-- - the company cannot change the deliverable link, and a changed deadline must be in the future.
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
       or new.feedback is distinct from old.feedback
       or new.due_at is distinct from old.due_at
       or new.evaluation_criteria is distinct from old.evaluation_criteria then
      raise exception 'student cannot modify prompt or feedback';
    end if;
    if old.due_at is not null and now() > old.due_at then
      raise exception 'validation: task deadline has passed';
    end if;
    if char_length(btrim(coalesce(new.submission, ''))) = 0
       and char_length(btrim(coalesce(new.submission_url, ''))) = 0 then
      raise exception 'validation: submission is required';
    end if;
    new.status := 'submitted';
    new.submitted_at := now();
    return new;
  elsif v_is_company then
    if new.submission is distinct from old.submission
       or new.submission_url is distinct from old.submission_url
       or new.status is distinct from old.status
       or new.submitted_at is distinct from old.submitted_at then
      raise exception 'company cannot modify student submission';
    end if;
    if new.due_at is distinct from old.due_at and new.due_at is not null and new.due_at <= now() then
      raise exception 'validation: task due date must be in the future';
    end if;
    return new;
  end if;
  raise exception 'forbidden task update';
end;
$$;

-- CHECK helpers run as the writing role: same grants as is_valid_gallery_urls (20261212000100).
revoke execute on function public.is_valid_selection_steps(text[]) from public, anon;
revoke execute on function public.is_valid_project_attachments(jsonb) from public, anon;
grant execute on function public.is_valid_selection_steps(text[]) to authenticated;
grant execute on function public.is_valid_project_attachments(jsonb) to authenticated;
