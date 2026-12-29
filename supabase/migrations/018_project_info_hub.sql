-- 018_project_info_hub.sql
-- Project Info Hub: per-project summary/status + categorized global info items
-- (links, masked credentials, key-value pairs, pinned notes) with strict RLS
-- and Supabase Realtime support.

-- 1. Add project summary fields to public.projects
alter table public.projects
  add column if not exists description text not null default '',
  add column if not exists project_status text not null default 'active';

alter table public.projects
  drop constraint if exists projects_description_len,
  drop constraint if exists projects_status_valid;

alter table public.projects
  add constraint projects_description_len
    check (char_length(description) <= 500),
  add constraint projects_status_valid
    check (project_status in ('active', 'learning', 'on_hold', 'completed'));

-- 2. Create public.project_info_items
create table if not exists public.project_info_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null default 'kv'
    check (item_type in ('link', 'credential', 'kv', 'note')),
  category text not null default 'General'
    check (char_length(trim(category)) >= 1 and char_length(category) <= 40),
  title text not null
    check (char_length(trim(title)) >= 1 and char_length(title) <= 120),
  value text not null default ''
    check (char_length(value) <= 5000),
  secret_value text not null default ''
    check (char_length(secret_value) <= 500),
  extra_note text not null default ''
    check (char_length(extra_note) <= 500),
  is_shared boolean not null default true,
  is_pinned boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.project_info_items replica identity full;

create index if not exists project_info_items_project_order_idx
  on public.project_info_items (project_id, is_pinned desc, sort_order asc, created_at desc);

create index if not exists project_info_items_project_shared_idx
  on public.project_info_items (project_id, is_shared);

-- 3. Integrity trigger
create or replace function public.enforce_project_info_item_integrity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Project info ownership cannot be changed.'
        using errcode = '42501';
    end if;
    if new.project_id is distinct from old.project_id then
      raise exception 'Project info item cannot be moved between projects.'
        using errcode = '42501';
    end if;
  end if;

  if not exists (
    select 1
    from public.projects p
    where p.id = new.project_id
      and p.owner_id = new.owner_id
  ) then
    raise exception 'Project info item must belong to a project owned by the creator.'
      using errcode = '42501';
  end if;

  new.title := trim(coalesce(new.title, ''));
  new.category := coalesce(nullif(trim(coalesce(new.category, '')), ''), 'General');
  new.value := coalesce(new.value, '');
  new.extra_note := coalesce(new.extra_note, '');

  if new.item_type <> 'credential' then
    new.secret_value := '';
  else
    new.secret_value := coalesce(new.secret_value, '');
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_enforce_project_info_item_integrity on public.project_info_items;
create trigger trg_enforce_project_info_item_integrity
  before insert or update on public.project_info_items
  for each row
  execute function public.enforce_project_info_item_integrity();

-- 4. Row-Level Security (Owner full control; Collaborators read-only on shared items)
alter table public.project_info_items enable row level security;

drop policy if exists "Owners and collaborators view project info" on public.project_info_items;
create policy "Owners and collaborators view project info"
  on public.project_info_items
  for select
  to authenticated
  using (
    (select auth.uid()) = owner_id
    or (
      is_shared = true
      and public.user_has_assigned_task_in_project(project_id)
    )
  );

drop policy if exists "Owners insert project info" on public.project_info_items;
create policy "Owners insert project info"
  on public.project_info_items
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Owners update project info" on public.project_info_items;
create policy "Owners update project info"
  on public.project_info_items
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Owners delete project info" on public.project_info_items;
create policy "Owners delete project info"
  on public.project_info_items
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- 5. Enable Supabase Realtime on project_info_items
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'project_info_items'
  ) then
    alter publication supabase_realtime add table public.project_info_items;
  end if;
end
$$;
