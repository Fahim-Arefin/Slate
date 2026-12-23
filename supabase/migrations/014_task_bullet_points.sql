-- 014_task_bullet_points.sql
-- Add collapsible bullet_points jsonb column to public.tasks and guard it for non-owner collaborators

alter table public.tasks
  add column if not exists bullet_points jsonb not null default '[]'::jsonb;

alter table public.tasks
  drop constraint if exists tasks_bullet_points_valid;

alter table public.tasks
  add constraint tasks_bullet_points_valid
    check (jsonb_typeof(bullet_points) = 'array' and jsonb_array_length(bullet_points) <= 30);

-- Keep enforce_task_update_permissions() in sync and block collaborator edits to bullet_points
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

  -- Always block primary key mutation for authenticated callers
  if new.id is distinct from old.id then
    raise exception 'Task ID cannot be changed.'
      using errcode = '42501';
  end if;

  -- Block direct client writes to server-managed notification/recurrence stamps
  new.assigned_notified_at := old.assigned_notified_at;
  new.completed_notified_at := old.completed_notified_at;
  new.start_notified_at := old.start_notified_at;
  new.overdue_notified_at := old.overdue_notified_at;
  new.overdue_notified_status := old.overdue_notified_status;
  new.recurrence_spawned_at := old.recurrence_spawned_at;

  -- Non-owner collaborators: allow ONLY status, position, collaborator_note, is_blocked, blocked_reason, updated_at
  if caller_uid is distinct from old.user_id then
    if new.title is distinct from old.title
       or new.notes is distinct from old.notes
       or new.priority is distinct from old.priority
       or new.start_date is distinct from old.start_date
       or new.end_date is distinct from old.end_date
       or new.assignee_id is distinct from old.assignee_id
       or new.assignee_name is distinct from old.assignee_name
       or new.assignee_email is distinct from old.assignee_email
       or new.project_id is distinct from old.project_id
       or new.tags is distinct from old.tags
       or new.links is distinct from old.links
       or new.images is distinct from old.images
       or new.bullet_points is distinct from old.bullet_points
       or new.recurrence_rule is distinct from old.recurrence_rule
       or new.created_at is distinct from old.created_at
    then
      raise exception 'Collaborators can only update task status, position, collaborator notes, and blocker status.'
        using errcode = '42501';
    end if;
  else
    -- Owner edits: auto-reset reminder stamps when relevant fields change
    if new.assignee_email is distinct from old.assignee_email then
      new.assigned_notified_at := null;
    end if;
    if new.start_date is distinct from old.start_date then
      new.start_notified_at := null;
    end if;
    if new.end_date is distinct from old.end_date then
      new.overdue_notified_status := null;
      new.overdue_notified_at := null;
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
