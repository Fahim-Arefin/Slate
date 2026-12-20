-- Slate v6: Strict Option-B collaborator permissions, collaborator notes,
-- email cooldown tracking, atomic JSON import RPC, and Realtime publication.

-- 1. New columns on public.tasks
alter table public.tasks
  add column if not exists collaborator_note text not null default '',
  add column if not exists assigned_notified_at timestamptz,
  add column if not exists completed_notified_at timestamptz;

-- 2. Harden SELECT and UPDATE RLS policies (fixes empty-string coalesce trap)
drop policy if exists "Users can view their own tasks" on public.tasks;
create policy "Users can view their own tasks"
  on public.tasks
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (
      assignee_email is not null
      and nullif(trim((select auth.jwt() ->> 'email')), '') is not null
      and lower(assignee_email) = lower(trim((select auth.jwt() ->> 'email')))
    )
  );

drop policy if exists "Users can update their own tasks" on public.tasks;
create policy "Users can update their own tasks"
  on public.tasks
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (
      assignee_email is not null
      and nullif(trim((select auth.jwt() ->> 'email')), '') is not null
      and lower(assignee_email) = lower(trim((select auth.jwt() ->> 'email')))
    )
  )
  with check (
    (select auth.uid()) = user_id
    or (
      assignee_email is not null
      and nullif(trim((select auth.jwt() ->> 'email')), '') is not null
      and lower(assignee_email) = lower(trim((select auth.jwt() ->> 'email')))
    )
  );

-- 3. Column-level permission enforcement trigger (Option B: Boss vs Collaborator)
--    - Nobody can ever change user_id (prevents ownership hijacking).
--    - Collaborators (non-owners) can ONLY update status, collaborator_note, and updated_at.
--    - Service role (Edge Functions) is allowed to update notification timestamps.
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
  -- Always block ownership transfer
  if new.user_id is distinct from old.user_id then
    raise exception 'Task ownership (user_id) cannot be changed.'
      using errcode = '42501';
  end if;

  -- Allow service_role (Edge Functions) and postgres/dashboard maintenance
  if caller_role <> 'authenticated' then
    return new;
  end if;

  -- If the caller is NOT the task owner, restrict edits to status + collaborator_note + updated_at
  if caller_uid is distinct from old.user_id then
    if new.title is distinct from old.title
       or new.notes is distinct from old.notes
       or new.start_date is distinct from old.start_date
       or new.end_date is distinct from old.end_date
       or new.priority is distinct from old.priority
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

drop trigger if exists trg_enforce_task_update_permissions on public.tasks;
create trigger trg_enforce_task_update_permissions
  before update on public.tasks
  for each row
  execute function public.enforce_task_update_permissions();

-- 4. Atomic JSON Import RPC (replaces ONLY the caller's own tasks in one transaction)
create or replace function public.replace_user_tasks(p_tasks jsonb)
returns setof public.tasks
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller_uid uuid := auth.uid();
begin
  if caller_uid is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if p_tasks is null or jsonb_typeof(p_tasks) <> 'array' then
    raise exception 'p_tasks must be a JSON array.' using errcode = '22023';
  end if;

  -- Delete only tasks owned by the caller (never touches tasks assigned to them by others)
  delete from public.tasks where user_id = caller_uid;

  if jsonb_array_length(p_tasks) = 0 then
    return;
  end if;

  return query
  insert into public.tasks (
    id,
    user_id,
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

grant execute on function public.replace_user_tasks(jsonb) to authenticated;

-- 5. Enable Supabase Realtime for public.tasks (idempotent)
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tasks'
  ) then
    alter publication supabase_realtime add table public.tasks;
  end if;
end
$$;
