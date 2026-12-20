-- Slate v10: Fix PL/pgSQL SELECT INTO overwriting v_actor_role with NULL
-- when a regular user has no row in public.user_roles yet.

-- 1. Backfill any auth.users missing from public.user_roles
insert into public.user_roles (user_id, email, role)
select
  u.id,
  lower(coalesce(u.email, '')),
  case
    when lower(coalesce(u.email, '')) = 'minhajul.arefin.fahim@gmail.com' then 'super_admin'
    else 'user'
  end
from auth.users u
on conflict (user_id) do nothing;

-- 2. Fix log_workspace_activity() so v_actor_role is NEVER null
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
  if v_actor_id is null then
    return coalesce(new, old);
  end if;

  select role into v_actor_role
  from public.user_roles
  where user_id = v_actor_id;

  v_actor_role := coalesce(v_actor_role, 'user');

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
