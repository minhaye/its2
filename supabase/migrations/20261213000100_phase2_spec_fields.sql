-- Phase 2 spec alignment found by the 2026-12-13 audit (docs/DEVELOPMENT_LOG.md ISSUE-014, ISSUE-016).
-- Apply after 20261212000200_phase2_party_checks_local_date.sql. Safe to re-run.
--
--   Task 07 ①  companies.address        office address shown on the company profile
--   Task 06 ②  projects.technologies    technologies used, as free text. Skill evidence and
--                                        matching keep using the shared skill catalog
--                                        (project_skills); this column is descriptive only.
--   Task 13 ②  scouts.selection_reason  every NEW scout must state why the student was chosen.
--                                        Enforced by an AFTER INSERT trigger, not a CHECK, so
--                                        accepting/declining an older scout is never blocked.
--
-- Grants on companies/projects are table-level (20261209000200), so the new columns need no
-- extra grant; existing RLS policies already limit who can update each row.

-- ---------------------------------------------------------------------------
-- 1. Task 07 ①: company address
-- ---------------------------------------------------------------------------
alter table public.companies
  add column if not exists address text not null default '';

alter table public.companies drop constraint if exists companies_address_length_check;
alter table public.companies add constraint companies_address_length_check
  check (char_length(address) <= 300);

-- ---------------------------------------------------------------------------
-- 2. Task 06 ②: technologies used in a project
-- ---------------------------------------------------------------------------
alter table public.projects
  add column if not exists technologies text not null default '';

alter table public.projects drop constraint if exists projects_technologies_length_check;
alter table public.projects add constraint projects_technologies_length_check
  check (char_length(technologies) <= 300);

-- ---------------------------------------------------------------------------
-- 3. Task 13 ②: a scout must include a selection reason
-- ---------------------------------------------------------------------------
-- AFTER INSERT: it runs only once the BEFORE triggers (membership, listing, visibility,
-- duplicates), the RLS WITH CHECK policy and the table constraints have accepted the row, so an
-- unauthorized caller always gets the permission error, never this validation message.
-- Raising here aborts the statement, so the scout and its notifications are not kept.
create or replace function public.require_scout_selection_reason()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if char_length(btrim(coalesce(new.selection_reason, ''))) = 0 then
    raise exception 'validation: scout selection reason is required';
  end if;
  return null;
end;
$$;

drop trigger if exists trg_scouts_before_insert_reason on public.scouts;
drop trigger if exists trg_scouts_after_insert_require_reason on public.scouts;
create trigger trg_scouts_after_insert_require_reason
after insert on public.scouts
for each row execute function public.require_scout_selection_reason();

-- Trigger functions are not callable by clients (same rule as the hardening migration).
revoke execute on function public.require_scout_selection_reason() from public, anon, authenticated;
