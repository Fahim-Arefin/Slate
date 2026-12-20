-- Slate v8: Manual drag-and-drop task ordering (position column)

-- 1. Add position column to public.tasks
alter table public.tasks
  add column if not exists position double precision not null default 0;

-- 2. Backfill initial positions per (project_id, status) ordered by newest first
with ranked as (
  select
    id,
    row_number() over (
      partition by project_id, status
      order by created_at desc
    ) * 1000.0 as init_pos
  from public.tasks
)
update public.tasks t
set position = r.init_pos
from ranked r
where t.id = r.id
  and t.position = 0;

create index if not exists tasks_project_status_pos_idx
  on public.tasks (project_id, status, position);

-- 3. Update Option-B update permission trigger so collaborators can also set position when dragging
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
      raise exception 'Collaborators can only update task status, position, and collaborator notes.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- 4. Update replace_user_tasks RPC to preserve position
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
    position,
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
    coalesce(nullif(item->>'position', '')::double precision, ord * 1000.0),
    case
      when nullif(trim(coalesce(item->>'assignee_email', '')), '') is not null
        then nullif(trim(coalesce(item->>'assignee_name', '')), '')
      else null
    end,
    lower(nullif(trim(coalesce(item->>'assignee_email', '')), '')),
    coalesce(nullif(item->>'created_at', '')::timestamptz, now()),
    coalesce(nullif(item->>'updated_at', '')::timestamptz, now())
  from jsonb_array_elements(p_tasks) with ordinality as t(item, ord)
  where char_length(trim(coalesce(item->>'title', ''))) > 0
  returning *;
end;
$$;

grant execute on function public.replace_user_tasks(jsonb, uuid) to authenticated;
