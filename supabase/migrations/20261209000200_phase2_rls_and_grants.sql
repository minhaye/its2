-- MVP Phase 2 RLS & Explicit Grants
-- Default-deny for anon; authenticated users access only authorized rows & columns.

revoke all on schema public from public;
grant usage on schema public to anon, authenticated, service_role;

-- Reset privileges only on this app's tables. Other apps may share public.
-- These tables use UUID identifiers and do not own any sequences.
revoke all on table
  public.profiles, public.skills, public.student_profiles, public.student_skills,
  public.projects, public.project_skills, public.achievements, public.achievement_skills,
  public.companies, public.company_contacts, public.company_members,
  public.internships, public.internship_skills, public.saved_internships,
  public.applications, public.scouts, public.conversations, public.messages,
  public.notifications, public.practical_tasks, public.evaluations
from anon, authenticated;

grant select on public.skills to anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update on public.student_profiles to authenticated;
grant select, insert, update, delete on public.student_skills to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, delete on public.project_skills to authenticated;
grant select, insert, update, delete on public.achievements to authenticated;
grant select, insert, delete on public.achievement_skills to authenticated;

grant select, update on public.companies to authenticated;
grant select, update on public.company_contacts to authenticated;
grant select on public.company_members to authenticated;

grant select, insert, update, delete on public.internships to authenticated;
grant select, insert, update, delete on public.internship_skills to authenticated;
grant select, insert, delete on public.saved_internships to authenticated;

grant select, insert, update on public.applications to authenticated;
grant select, insert, update on public.scouts to authenticated;
grant select, insert, update on public.conversations to authenticated;
grant select, insert, update on public.messages to authenticated;
grant select, update on public.notifications to authenticated;
grant select, insert, update on public.practical_tasks to authenticated;
grant select, insert, update, delete on public.evaluations to authenticated;

grant execute on function public.register_account_profile(text, text, text, text) to authenticated;

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.skills enable row level security;
alter table public.student_profiles enable row level security;
alter table public.student_skills enable row level security;
alter table public.projects enable row level security;
alter table public.project_skills enable row level security;
alter table public.achievements enable row level security;
alter table public.achievement_skills enable row level security;
alter table public.companies enable row level security;
alter table public.company_contacts enable row level security;
alter table public.company_members enable row level security;
alter table public.internships enable row level security;
alter table public.internship_skills enable row level security;
alter table public.saved_internships enable row level security;
alter table public.applications enable row level security;
alter table public.scouts enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.practical_tasks enable row level security;
alter table public.evaluations enable row level security;

-- skills: readable by anyone
create policy skills_read_all on public.skills
for select to anon, authenticated
using (true);

-- profiles: owner read & update own non-role fields
create policy profiles_select_own on public.profiles
for select to authenticated
using (id = auth.uid());

create policy profiles_update_own on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- student_profiles
create policy student_profiles_select_visible on public.student_profiles
for select to authenticated
using (public.can_view_student_portfolio(user_id));

create policy student_profiles_insert_own on public.student_profiles
for insert to authenticated
with check (user_id = auth.uid() and public.current_user_role() = 'student');

create policy student_profiles_update_own on public.student_profiles
for update to authenticated
using (user_id = auth.uid() and public.current_user_role() = 'student')
with check (user_id = auth.uid() and public.current_user_role() = 'student');

-- student_skills
create policy student_skills_select_visible on public.student_skills
for select to authenticated
using (public.can_view_student_portfolio(student_id));

create policy student_skills_manage_own on public.student_skills
for all to authenticated
using (student_id = auth.uid() and public.current_user_role() = 'student')
with check (student_id = auth.uid() and public.current_user_role() = 'student');

-- projects & project_skills
create policy projects_select_visible on public.projects
for select to authenticated
using (public.can_view_student_portfolio(student_id));

create policy projects_manage_own on public.projects
for all to authenticated
using (student_id = auth.uid() and public.current_user_role() = 'student')
with check (student_id = auth.uid() and public.current_user_role() = 'student');

create policy project_skills_select_visible on public.project_skills
for select to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id and public.can_view_student_portfolio(p.student_id)
  )
);

create policy project_skills_manage_own on public.project_skills
for all to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id and p.student_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id and p.student_id = auth.uid()
  )
);

-- achievements & achievement_skills
create policy achievements_select_visible on public.achievements
for select to authenticated
using (public.can_view_student_portfolio(student_id));

create policy achievements_manage_own on public.achievements
for all to authenticated
using (student_id = auth.uid() and public.current_user_role() = 'student')
with check (student_id = auth.uid() and public.current_user_role() = 'student');

create policy achievement_skills_select_visible on public.achievement_skills
for select to authenticated
using (
  exists (
    select 1 from public.achievements a
    where a.id = achievement_id and public.can_view_student_portfolio(a.student_id)
  )
);

create policy achievement_skills_manage_own on public.achievement_skills
for all to authenticated
using (
  exists (
    select 1 from public.achievements a
    where a.id = achievement_id and a.student_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.achievements a
    where a.id = achievement_id and a.student_id = auth.uid()
  )
);

-- companies, company_contacts & company_members
create policy companies_select_authenticated on public.companies
for select to authenticated
using (true);

create policy companies_update_member on public.companies
for update to authenticated
using (public.is_company_member(id))
with check (public.is_company_member(id));

create policy company_contacts_select_authorized on public.company_contacts
for select to authenticated
using (
  public.is_company_member(company_id)
  or exists (
    select 1 from public.applications a
    where a.company_id = company_contacts.company_id
      and a.student_id = auth.uid()
      and a.status in ('interview', 'accepted')
  )
  or exists (
    select 1 from public.scouts s
    where s.company_id = company_contacts.company_id
      and s.student_id = auth.uid()
      and s.status = 'accepted'
  )
);

create policy company_contacts_update_member on public.company_contacts
for update to authenticated
using (public.is_company_member(company_id))
with check (public.is_company_member(company_id));

create policy company_members_select_own on public.company_members
for select to authenticated
using (user_id = auth.uid() or public.is_company_member(company_id));

-- internships & internship_skills
create policy internships_select_visible on public.internships
for select to authenticated
using (status = 'published' or public.is_company_member(company_id));

create policy internships_manage_member on public.internships
for all to authenticated
using (public.is_company_member(company_id))
with check (public.is_company_member(company_id));

create policy internship_skills_select_visible on public.internship_skills
for select to authenticated
using (
  exists (
    select 1 from public.internships i
    where i.id = internship_id and (i.status = 'published' or public.is_company_member(i.company_id))
  )
);

create policy internship_skills_manage_member on public.internship_skills
for all to authenticated
using (
  exists (
    select 1 from public.internships i
    where i.id = internship_id and public.is_company_member(i.company_id)
  )
)
with check (
  exists (
    select 1 from public.internships i
    where i.id = internship_id and public.is_company_member(i.company_id)
  )
);

-- saved_internships
create policy saved_internships_manage_own on public.saved_internships
for all to authenticated
using (student_id = auth.uid() and public.current_user_role() = 'student')
with check (student_id = auth.uid() and public.current_user_role() = 'student');

-- applications
create policy applications_select_party on public.applications
for select to authenticated
using (student_id = auth.uid() or public.is_company_member(company_id));

create policy applications_insert_student on public.applications
for insert to authenticated
with check (student_id = auth.uid() and public.current_user_role() = 'student');

create policy applications_update_party on public.applications
for update to authenticated
using (student_id = auth.uid() or public.is_company_member(company_id))
with check (student_id = auth.uid() or public.is_company_member(company_id));

-- scouts
create policy scouts_select_party on public.scouts
for select to authenticated
using (student_id = auth.uid() or public.is_company_member(company_id));

create policy scouts_insert_company on public.scouts
for insert to authenticated
with check (public.is_company_member(company_id));

create policy scouts_update_student on public.scouts
for update to authenticated
using (student_id = auth.uid())
with check (student_id = auth.uid());

-- conversations & messages
create policy conversations_select_party on public.conversations
for select to authenticated
using (student_id = auth.uid() or public.is_company_member(company_id));

create policy conversations_insert_party on public.conversations
for insert to authenticated
with check (student_id = auth.uid() or public.is_company_member(company_id));

create policy messages_select_party on public.messages
for select to authenticated
using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.student_id = auth.uid() or public.is_company_member(c.company_id))
  )
);

create policy messages_insert_party on public.messages
for insert to authenticated
with check (
  sender_user_id = auth.uid()
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (
        (sender_role = 'student' and c.student_id = auth.uid())
        or (sender_role = 'company' and public.is_company_member(c.company_id))
      )
  )
);

create policy messages_update_read on public.messages
for update to authenticated
using (
  sender_user_id <> auth.uid()
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.student_id = auth.uid() or public.is_company_member(c.company_id))
  )
)
with check (
  sender_user_id <> auth.uid()
);

-- notifications
create policy notifications_select_own on public.notifications
for select to authenticated
using (recipient_user_id = auth.uid());

create policy notifications_update_own on public.notifications
for update to authenticated
using (recipient_user_id = auth.uid())
with check (recipient_user_id = auth.uid());

-- practical_tasks
create policy tasks_select_party on public.practical_tasks
for select to authenticated
using (student_id = auth.uid() or public.is_company_member(company_id));

create policy tasks_insert_company on public.practical_tasks
for insert to authenticated
with check (public.is_company_member(company_id));

create policy tasks_update_party on public.practical_tasks
for update to authenticated
using (student_id = auth.uid() or public.is_company_member(company_id))
with check (student_id = auth.uid() or public.is_company_member(company_id));

-- evaluations: strictly private to owning company members
create policy evaluations_manage_company on public.evaluations
for all to authenticated
using (public.is_company_member(company_id))
with check (public.is_company_member(company_id));
