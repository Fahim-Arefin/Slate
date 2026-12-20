-- Slate v9: Admin Roles (Super Admin / Admin / User) + Automatic Activity Audit Logs

-- 1. User roles table
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  role text not null default 'user' check (role in ('super_admin', 'admin', 'user')),
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;

-- Helper function (SECURITY DEFINER to avoid recursive RLS)
create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select role from public.user_roles where user_id = auth.uid()),
    'user'
  );
$$;

grant execute on function public.get_my_role() to authenticated;

drop policy if exists "Users read own role or admins read all" on public.user_roles;
create policy "Users read own role or admins read all"
  on public.user_roles
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or public.get_my_role() in ('super_admin', 'admin')
  );

-- Seed existing auth.users into user_roles, promoting minhajul.arefin.fahim@gmail.com to super_admin
insert into public.user_roles (user_id, email, role)
select
  u.id,
  lower(coalesce(u.email, '')),
  case
    when lower(coalesce(u.email, '')) = 'minhajul.arefin.fahim@gmail.com' then 'super_admin'
    else 'user'
  end
from auth.users u
on conflict (user_id) do update
set
  email = excluded.email,
  role = case
    when lower(excluded.email) = 'minhajul.arefin.fahim@gmail.com' then 'super_admin'
    else public.user_roles.role
  end,
  updated_at = now();

-- 2. Activity logs table
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text not null default '',
  actor_role text not null default 'user',
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_created_at_idx
  on public.activity_logs (created_at desc);

create index if not exists activity_logs_actor_id_idx
  on public.activity_logs (actor_id, created_at desc);

alter table public.activity_logs enable row level security;

drop policy if exists "Admins read all activity logs and users read own" on public.activity_logs;
create policy "Admins read all activity logs and users read own"
  on public.activity_logs
  for select
  to authenticated
  using (
    (select auth.uid()) = actor_id
    or public.get_my_role() in ('super_admin', 'admin')
  );

-- 3. Automatic activity logging trigger function
create or replace function public.log_workspace_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_actor_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_actor_role text := 'user';
  v_action text;
  v_entity_id text;
  v_details jsonb := '{}'::jsonb;
begin
  -- Skip system/service_role background updates (like cron notification stamps)
  if v_actor_id is null then
    return coalesce(new, old);
  end if;

  select coalesce(role, 'user') into v_actor_role
  from public.user_roles
  where user_id = v_actor_id;

  if tg_table_name = 'tasks' then
    if tg_op = 'INSERT' then
      v_action := 'task_created';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object(
        'title', new.title,
        'status', new.status,
        'priority', new.priority,
        'assignee_email', coalesce(new.assignee_email, '')
      );
    elsif tg_op = 'DELETE' then
      v_action := 'task_deleted';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object('title', old.title);
    elsif tg_op = 'UPDATE' then
      -- Ignore pure position-only drag reorders to avoid log noise
      if new.status is not distinct from old.status
         and new.title is not distinct from old.title
         and new.notes is not distinct from old.notes
         and new.collaborator_note is not distinct from old.collaborator_note
         and new.priority is not distinct from old.priority
         and new.assignee_email is not distinct from old.assignee_email
         and new.project_id is not distinct from old.project_id
      then
        return new;
      end if;

      v_entity_id := new.id::text;
      if new.status is distinct from old.status then
        v_action := case when new.status = 'done' then 'task_completed' else 'task_status_changed' end;
        v_details := jsonb_build_object(
          'title', new.title,
          'from_status', old.status,
          'to_status', new.status
        );
      elsif new.collaborator_note is distinct from old.collaborator_note then
        v_action := 'collaborator_note_updated';
        v_details := jsonb_build_object('title', new.title);
      elsif new.assignee_email is distinct from old.assignee_email then
        v_action := 'task_assigned';
        v_details := jsonb_build_object(
          'title', new.title,
          'assignee_email', coalesce(new.assignee_email, '')
        );
      else
        v_action := 'task_updated';
        v_details := jsonb_build_object('title', new.title);
      end if;
    end if;
  elsif tg_table_name = 'projects' then
    if tg_op = 'INSERT' then
      v_action := 'project_created';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object('name', new.name);
    elsif tg_op = 'UPDATE' and new.name is distinct from old.name then
      v_action := 'project_renamed';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object('from', old.name, 'to', new.name);
    elsif tg_op = 'DELETE' then
      v_action := 'project_deleted';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object('name', old.name);
    else
      return coalesce(new, old);
    end if;
  elsif tg_table_name = 'collaborators' then
    if tg_op = 'INSERT' then
      v_action := 'collaborator_added';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object('name', new.name, 'email', new.email);
    elsif tg_op = 'DELETE' then
      v_action := 'collaborator_removed';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object('name', old.name, 'email', old.email);
    else
      return coalesce(new, old);
    end if;
  end if;

  if v_action is not null then
    insert into public.activity_logs (actor_id, actor_email, actor_role, action, entity_type, entity_id, details)
    values (v_actor_id, v_actor_email, v_actor_role, v_action, tg_table_name, v_entity_id, v_details);
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_log_tasks_activity on public.tasks;
create trigger trg_log_tasks_activity
  after insert or update or delete on public.tasks
  for each row execute function public.log_workspace_activity();

drop trigger if exists trg_log_projects_activity on public.projects;
create trigger trg_log_projects_activity
  after insert or update or delete on public.projects
  for each row execute function public.log_workspace_activity();

drop trigger if exists trg_log_collaborators_activity on public.collaborators;
create trigger trg_log_collaborators_activity
  after insert or delete on public.collaborators
  for each row execute function public.log_workspace_activity();
