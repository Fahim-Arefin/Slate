-- Slate v7: Projects (max 3 per user) + separate Collaboration Projects support

-- 1. Create public.projects table
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_email text not null default '',
  name text not null check (char_length(trim(name)) > 0 and char_length(trim(name)) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_owner_id_idx
  on public.projects (owner_id, created_at);

alter table public.projects enable row level security;

-- 2. Add project_id column to public.tasks
alter table public.tasks
  add column if not exists project_id uuid references public.projects(id) on delete cascade;

create index if not exists tasks_project_id_idx
  on public.tasks (project_id);

-- 3. Backfill a default "Personal" project for existing users who have tasks
insert into public.projects (owner_id, owner_email, name)
select distinct
  t.user_id,
  lower(coalesce(u.email, '')),
  'Personal'
from public.tasks t
left join auth.users u on u.id = t.user_id
where not exists (
  select 1 from public.projects p where p.owner_id = t.user_id
);

update public.tasks t
set project_id = (
  select p.id
  from public.projects p
  where p.owner_id = t.user_id
  order by p.created_at asc
  limit 1
)
where t.project_id is null;

-- 4. SECURITY DEFINER helper to check if the caller has an assigned task in a project
--    (avoids circular RLS recursion between projects and tasks)
create or replace function public.user_has_assigned_task_in_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tasks t
    where t.project_id = p_project_id
      and t.assignee_email is not null
      and nullif(trim(auth.jwt() ->> 'email'), '') is not null
      and lower(t.assignee_email) = lower(trim(auth.jwt() ->> 'email'))
  );
$$;

grant execute on function public.user_has_assigned_task_in_project(uuid) to authenticated;

-- 5. RLS policies on public.projects
drop policy if exists "Users view own or collaborating projects" on public.projects;
create policy "Users view own or collaborating projects"
  on public.projects
  for select
  to authenticated
  using (
    (select auth.uid()) = owner_id
    or public.user_has_assigned_task_in_project(id)
  );

drop policy if exists "Users create their own projects" on public.projects;
create policy "Users create their own projects"
  on public.projects
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users update their own projects" on public.projects;
create policy "Users update their own projects"
  on public.projects
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users delete their own projects" on public.projects;
create policy "Users delete their own projects"
  on public.projects
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- 6. Hard limit: at most 3 projects per user (enforced at DB level)
create or replace function public.enforce_max_three_projects()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  project_count integer;
begin
  select count(*) into project_count
  from public.projects
  where owner_id = new.owner_id;

  if project_count >= 3 then
    raise exception 'You can create at most 3 projects.'
      using errcode = 'P0001';
  end if;

  if coalesce(trim(new.owner_email), '') = '' then
    new.owner_email := lower(coalesce(trim(auth.jwt() ->> 'email'), ''));
  else
    new.owner_email := lower(trim(new.owner_email));
  end if;

  new.name := trim(new.name);
  return new;
end;
$$;

drop trigger if exists trg_enforce_max_three_projects on public.projects;
create trigger trg_enforce_max_three_projects
  before insert on public.projects
  for each row
  execute function public.enforce_max_three_projects();

-- 7. Ensure tasks can only belong to a project owned by the task owner
create or replace function public.enforce_task_project_ownership()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  proj_owner uuid;
begin
  if new.project_id is not null then
    select owner_id into proj_owner
    from public.projects
    where id = new.project_id;

    if proj_owner is null or proj_owner <> new.user_id then
      raise exception 'Tasks can only be placed in projects owned by the task creator.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_task_project_ownership on public.tasks;
create trigger trg_enforce_task_project_ownership
  before insert or update of project_id, user_id on public.tasks
  for each row
  execute function public.enforce_task_project_ownership();

-- 8. Extend Option-B update permission trigger to also lock project_id for collaborators
create or replace function public.enforce_task_update_permissions()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller_role text := coalesce(auth.role(), '');
  caller_uid uuid := auth.uid();
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'Task ownership (user_id) cannot be changed.'
      using errcode = '42501';
  end if;

  if caller_role <> 'authenticated' then
    return new;
  end if;

  if caller_uid is distinct from old.user_id then
    if new.title is distinct from old.title
       or new.notes is distinct from old.notes
       or new.start_date is distinct from old.start_date
       or new.end_date is distinct from old.end_date
       or new.priority is distinct from old.priority
       or new.project_id is distinct from old.project_id
       or new.assignee_id is distinct from old.assignee_id
       or new.assignee_name is distinct from old.assignee_name
       or new.assignee_email is distinct from old.assignee_email
       or new.start_notified_at is distinct from old.start_notified_at
       or new.overdue_notified_at is distinct from old.overdue_notified_at
       or new.overdue_notified_status is distinct from old.overdue_notified_status
       or new.assigned_notified_at is distinct from old.assigned_notified_at
       or new.completed_notified_at is distinct from old.completed_notified_at
       or new.created_at is distinct from old.created_at
    then
      raise exception 'Collaborators can only update task status and collaborator notes.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- 9. Update atomic JSON Import RPC to support project-scoped import
drop function if exists public.replace_user_tasks(jsonb);
create or replace function public.replace_user_tasks(
  p_tasks jsonb,
  p_project_id uuid default null
)
returns setof public.tasks
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller_uid uuid := auth.uid();
  target_project_id uuid := p_project_id;
begin
  if caller_uid is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if p_tasks is null or jsonb_typeof(p_tasks) <> 'array' then
    raise exception 'p_tasks must be a JSON array.' using errcode = '22023';
  end if;

  if target_project_id is not null then
    if not exists (
      select 1 from public.projects where id = target_project_id and owner_id = caller_uid
    ) then
      raise exception 'Target project not found or not owned by you.' using errcode = '42501';
    end if;
    delete from public.tasks where user_id = caller_uid and project_id = target_project_id;
  else
    select id into target_project_id
    from public.projects
    where owner_id = caller_uid
    order by created_at asc
    limit 1;
    delete from public.tasks where user_id = caller_uid;
  end if;

  if jsonb_array_length(p_tasks) = 0 then
    return;
  end if;

  return query
  insert into public.tasks (
    id,
    user_id,
    project_id,
    title,
    notes,
    collaborator_note,
    start_date,
    end_date,
    priority,
    status,
    assignee_name,
    assignee_email,
    created_at,
    updated_at
  )
  select
    coalesce(nullif(item->>'id', '')::uuid, gen_random_uuid()),
    caller_uid,
    target_project_id,
    trim(coalesce(item->>'title', '')),
    coalesce(item->>'notes', ''),
    coalesce(item->>'collaborator_note', ''),
    nullif(trim(coalesce(item->>'start_date', '')), '')::date,
    nullif(trim(coalesce(item->>'end_date', '')), '')::date,
    case
      when item->>'priority' in ('high', 'medium', 'low') then item->>'priority'
      else 'medium'
    end,
    case
      when item->>'status' in ('todo', 'in_progress', 'done') then item->>'status'
      else 'todo'
    end,
    case
      when nullif(trim(coalesce(item->>'assignee_email', '')), '') is not null
        then nullif(trim(coalesce(item->>'assignee_name', '')), '')
      else null
    end,
    lower(nullif(trim(coalesce(item->>'assignee_email', '')), '')),
    coalesce(nullif(item->>'created_at', '')::timestamptz, now()),
    coalesce(nullif(item->>'updated_at', '')::timestamptz, now())
  from jsonb_array_elements(p_tasks) as item
  where char_length(trim(coalesce(item->>'title', ''))) > 0
  returning *;
end;
$$;

grant execute on function public.replace_user_tasks(jsonb, uuid) to authenticated;

-- 10. Enable Realtime for public.projects
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'projects'
  ) then
    alter publication supabase_realtime add table public.projects;
  end if;
end
$$;
