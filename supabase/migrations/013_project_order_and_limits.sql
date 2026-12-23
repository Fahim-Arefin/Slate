-- 013_project_order_and_limits.sql
-- 1. Add manual ordering `position` column to public.projects
-- 2. Add global `app_settings` table (default_project_limit = 3)
-- 3. Add per-user optional `project_limit` override on public.user_roles
-- 4. Update enforce_max_three_projects() to use dynamic global/per-user limits

alter table public.projects
  add column if not exists position integer not null default 0;

-- Backfill existing projects with sequential positions per owner
with ranked as (
  select id, (row_number() over (partition by owner_id order by created_at asc, id asc) - 1)::integer as pos
  from public.projects
)
update public.projects p
set position = r.pos
from ranked r
where p.id = r.id;

create index if not exists projects_owner_position_idx
  on public.projects (owner_id, position asc);

-- Global app settings table (readable by authenticated users, writable by service_role only)
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;

drop policy if exists "Authenticated users can read app settings" on public.app_settings;
create policy "Authenticated users can read app settings"
  on public.app_settings
  for select
  to authenticated
  using (true);

insert into public.app_settings (key, value)
values ('default_project_limit', '3'::jsonb)
on conflict (key) do nothing;

-- Optional per-user project limit override on user_roles (NULL = use global default)
alter table public.user_roles
  add column if not exists project_limit integer;

alter table public.user_roles
  drop constraint if exists user_roles_project_limit_range;
alter table public.user_roles
  add constraint user_roles_project_limit_range
  check (project_limit is null or (project_limit >= 1 and project_limit <= 50));

-- Update project creation trigger to enforce dynamic limit + auto-assign position
create or replace function public.enforce_max_three_projects()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  project_count integer;
  max_projects integer;
  next_pos integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('projects_limit:' || new.owner_id::text)
  );

  select count(*) into project_count
  from public.projects
  where owner_id = new.owner_id;

  select coalesce(
    (select ur.project_limit from public.user_roles ur where ur.user_id = new.owner_id),
    (select (s.value #>> '{}')::integer from public.app_settings s where s.key = 'default_project_limit'),
    3
  ) into max_projects;

  if max_projects < 1 then
    max_projects := 1;
  end if;

  if project_count >= max_projects then
    raise exception 'You can create at most % projects.', max_projects
      using errcode = 'P0001';
  end if;

  if coalesce(new.position, 0) = 0 and project_count > 0 then
    select coalesce(max(position), -1) + 1 into next_pos
    from public.projects
    where owner_id = new.owner_id;
    new.position := next_pos;
  end if;

  if coalesce(auth.role(), '') = 'authenticated' then
    new.owner_email := lower(coalesce(trim(auth.jwt() ->> 'email'), ''));
  elsif coalesce(trim(new.owner_email), '') = '' then
    new.owner_email := lower(coalesce(trim(auth.jwt() ->> 'email'), ''));
  else
    new.owner_email := lower(trim(new.owner_email));
  end if;

  new.name := trim(new.name);
  return new;
end;
$$;
