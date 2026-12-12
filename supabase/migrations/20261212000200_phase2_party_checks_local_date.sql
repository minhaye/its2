-- Phase 2 corrective migration (review of 2026-12-12; Tasks 02, 03, 07, 12, 13, 14).
--
-- 1) Party checks first (ISSUE-004 in docs/DEVELOPMENT_LOG.md).
--    The BEFORE INSERT validation triggers on scouts, conversations, practical_tasks and
--    evaluations are SECURITY DEFINER and run before RLS WITH CHECK. Their specific error
--    messages ("conflict: already applied", "connection required", ...) could tell a
--    non-member whether an unrelated student and company have applications or scouts.
--    A generic party check now runs before them. Triggers of the same timing fire in name
--    order, so the "trg_00_" prefix makes these run first. Server/admin contexts
--    (auth.uid() is null) are unchanged; anon has no INSERT privilege on these tables.
--    Triggers fired by other triggers (after_application_change, after_scout_update) keep
--    the acting user's auth.uid(), who is a party, so they still pass.
--
-- 2) Deadline date in the product's operating timezone (ISSUE-005).
--    validate_application_insert / validate_scout_insert compared the deadline with
--    current_date, which is the UTC date on Supabase, while the UI uses the local date.
--    For 7 hours after midnight in Vietnam the server still accepted applications and
--    scouts for listings the UI already showed as expired. The functions now evaluate
--    current_date in Asia/Ho_Chi_Minh (UTC+07). They format no timestamps, so nothing else
--    changes.

-- ---------------------------------------------------------------------------
-- 1. Party checks
-- ---------------------------------------------------------------------------

-- Company-owned rows (scouts, practical tasks, evaluations): the acting user must be a
-- member of new.company_id.
create or replace function public.guard_company_party_write()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is not null and not public.is_company_member(new.company_id) then
    raise exception 'forbidden: not a member of this company' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Conversations: the acting user must be the student or a member of the company.
create or replace function public.guard_conversation_party_insert()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is not null
     and new.student_id is distinct from auth.uid()
     and not public.is_company_member(new.company_id) then
    raise exception 'forbidden: not a party of this conversation' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_00_scouts_party_check on public.scouts;
create trigger trg_00_scouts_party_check
before insert on public.scouts
for each row execute function public.guard_company_party_write();

drop trigger if exists trg_00_tasks_party_check on public.practical_tasks;
create trigger trg_00_tasks_party_check
before insert on public.practical_tasks
for each row execute function public.guard_company_party_write();

drop trigger if exists trg_00_evaluations_party_check on public.evaluations;
create trigger trg_00_evaluations_party_check
before insert or update on public.evaluations
for each row execute function public.guard_company_party_write();

drop trigger if exists trg_00_conversations_party_check on public.conversations;
create trigger trg_00_conversations_party_check
before insert on public.conversations
for each row execute function public.guard_conversation_party_insert();

-- Trigger-only functions: not a client API.
revoke execute on function public.guard_company_party_write() from public, anon, authenticated;
revoke execute on function public.guard_conversation_party_insert() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Deadline checks use the Vietnam calendar date
-- ---------------------------------------------------------------------------

alter function public.validate_application_insert() set timezone to 'Asia/Ho_Chi_Minh';
alter function public.validate_scout_insert() set timezone to 'Asia/Ho_Chi_Minh';
