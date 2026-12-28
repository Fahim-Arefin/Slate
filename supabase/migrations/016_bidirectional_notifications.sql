-- 016_bidirectional_notifications.sql
-- Expand in-app bell notifications to all editable task & checklist changes (bidirectional)
-- and add exact deep-link target_tab / target_section columns.

-- 1. Add target_tab & target_section columns and expand allowed notification types
alter table public.notifications
  add column if not exists target_tab text,
  add column if not exists target_section text;

alter table public.notifications
  drop constraint if exists notifications_type_check,
  drop constraint if exists notifications_target_tab_valid,
  drop constraint if exists notifications_target_section_valid;

alter table public.notifications
  add constraint notifications_type_check
    check (
      type in (
        'task_assigned',
        'task_completed',
        'comment_added',
        'task_blocked',
        'task_unblocked',
        'task_updated',
        'subtask_updated'
      )
    ),
  add constraint notifications_target_tab_valid
    check (
      target_tab is null
      or target_tab in ('overview', 'plan', 'bullets', 'checklist', 'media', 'comments')
    ),
  add constraint notifications_target_section_valid
    check (
      target_section is null
      or target_section in (
        'title',
        'notes',
        'status',
        'priority',
        'dates',
        'project',
        'assignee',
        'recurrence',
        'blocked',
        'tags',
        'collabNote',
        'images',
        'links',
        'bullets',
        'checklist',
        'comments'
      )
    );

-- Partial index to keep 5-second subtask coalescing lookups fast
create index if not exists notifications_subtask_coalesce_idx
  on public.notifications (user_id, task_id, created_at desc)
  where type = 'subtask_updated' and read_at is null;

-- 2. Protect target_tab and target_section in read-only update guard
create or replace function public.enforce_notification_update_read_only()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'authenticated' then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.type is distinct from old.type
     or new.task_id is distinct from old.task_id
     or new.actor_email is distinct from old.actor_email
     or new.message is distinct from old.message
     or new.target_tab is distinct from old.target_tab
     or new.target_section is distinct from old.target_section
     or new.created_at is distinct from old.created_at
  then
    raise exception 'Only notification read_at can be updated.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_notification_update_read_only on public.notifications;
create trigger trg_enforce_notification_update_read_only
  before update on public.notifications
  for each row
  execute function public.enforce_notification_update_read_only();

-- 3. Comment added trigger -> jumps straight to Comments modal
create or replace function public.notify_on_task_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task_owner uuid;
  v_assignee_email text;
  v_task_title text;
  v_recipient_id uuid;
begin
  select user_id, assignee_email, title
  into v_task_owner, v_assignee_email, v_task_title
  from public.tasks
  where id = new.task_id;

  if v_task_owner is null then
    return new;
  end if;

  if new.author_id = v_task_owner then
    if nullif(trim(coalesce(v_assignee_email, '')), '') is not null then
      select id into v_recipient_id
      from auth.users
      where lower(email) = lower(trim(v_assignee_email))
      limit 1;
    end if;
  else
    v_recipient_id := v_task_owner;
  end if;

  if v_recipient_id is not null and v_recipient_id <> new.author_id then
    insert into public.notifications (
      user_id, type, task_id, actor_email, message, target_tab, target_section
    )
    values (
      v_recipient_id,
      'comment_added',
      new.task_id,
      new.author_email,
      'New comment on "' || v_task_title || '"',
      'comments',
      'comments'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_on_task_comment on public.task_comments;
create trigger trg_notify_on_task_comment
  after insert on public.task_comments
  for each row
  execute function public.notify_on_task_comment();

-- 4. Task assigned trigger -> jumps to Overview / Title
create or replace function public.notify_on_task_assigned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new_email text := lower(coalesce(trim(new.assignee_email), ''));
  v_old_email text := '';
  v_recipient_id uuid;
  v_actor_email text;
begin
  if v_new_email = '' then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    v_old_email := lower(coalesce(trim(old.assignee_email), ''));
    if v_new_email = v_old_email then
      return new;
    end if;
  end if;

  select id into v_recipient_id
  from auth.users
  where lower(email) = v_new_email
  limit 1;

  if v_recipient_id is not null and v_recipient_id <> new.user_id then
    v_actor_email := lower(coalesce(
      nullif(trim(auth.jwt() ->> 'email'), ''),
      (select email from auth.users where id = new.user_id),
      ''
    ));

    insert into public.notifications (
      user_id, type, task_id, actor_email, message, target_tab, target_section
    )
    values (
      v_recipient_id,
      'task_assigned',
      new.id,
      nullif(v_actor_email, ''),
      'Assigned to you: "' || new.title || '"',
      'overview',
      'title'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_on_task_assigned on public.tasks;
create trigger trg_notify_on_task_assigned
  after insert or update of assignee_email on public.tasks
  for each row
  execute function public.notify_on_task_assigned();

-- 5. Unified bidirectional task change trigger (replaces trg_notify_on_task_blocked & trg_notify_on_task_completed)
drop trigger if exists trg_notify_on_task_blocked on public.tasks;
drop trigger if exists trg_notify_on_task_completed on public.tasks;

create or replace function public.notify_on_task_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_uid uuid := auth.uid();
  v_actor_email text;
  v_recipient_id uuid;
  v_new_assignee text := lower(coalesce(trim(new.assignee_email), ''));
  v_old_assignee text := lower(coalesce(trim(old.assignee_email), ''));
  v_labels text[] := array[]::text[];
  v_count integer := 0;
  v_type text := null;
  v_target_tab text := null;
  v_target_section text := null;
  v_primary_key text := null;
  v_msg text;
  v_status_label text;
  v_priority_label text;
  v_extra_labels text;
begin
  -- Ignore service_role / cron background updates
  if v_actor_uid is null then
    return new;
  end if;

  -- Assignment changes are handled exclusively by trg_notify_on_task_assigned
  if v_new_assignee is distinct from v_old_assignee then
    return new;
  end if;

  -- Resolve recipient bidirectionally
  if v_actor_uid is distinct from new.user_id then
    v_recipient_id := new.user_id;
  elsif v_new_assignee <> '' then
    select id into v_recipient_id
    from auth.users
    where lower(email) = v_new_assignee
    limit 1;
  end if;

  if v_recipient_id is null or v_recipient_id = v_actor_uid then
    return new;
  end if;

  -- Inspect editable fields in priority order:
  -- blocked > collabNote > status > bullets > images > links > dates > notes > tags > priority > title > recurrence > project

  if new.is_blocked = true and old.is_blocked = false then
    v_labels := array_append(v_labels, 'blocked');
    v_primary_key := 'blocked';
    v_type := 'task_blocked';
    v_target_tab := 'plan';
    v_target_section := 'blocked';
  elsif new.is_blocked = false and old.is_blocked = true then
    v_labels := array_append(v_labels, 'unblocked');
    v_primary_key := 'unblocked';
    v_type := 'task_unblocked';
    v_target_tab := 'plan';
    v_target_section := 'blocked';
  elsif new.is_blocked = true
        and old.is_blocked = true
        and coalesce(new.blocked_reason, '') is distinct from coalesce(old.blocked_reason, '')
  then
    v_labels := array_append(v_labels, 'blocker reason');
    v_primary_key := 'blocked_reason';
    v_type := 'task_updated';
    v_target_tab := 'plan';
    v_target_section := 'blocked';
  end if;

  if coalesce(new.collaborator_note, '') is distinct from coalesce(old.collaborator_note, '') then
    v_labels := array_append(v_labels, 'collaborator note');
    if v_primary_key is null then
      v_primary_key := 'collabNote';
      v_type := 'task_updated';
      v_target_tab := 'plan';
      v_target_section := 'collabNote';
    end if;
  end if;

  if new.status is distinct from old.status then
    v_labels := array_append(v_labels, 'status');
    if v_primary_key is null then
      v_target_tab := 'overview';
      v_target_section := 'status';
      if new.status = 'done' then
        v_primary_key := 'completed';
        v_type := 'task_completed';
      elsif old.status = 'done' then
        v_primary_key := 'reopened';
        v_type := 'task_updated';
      else
        v_primary_key := 'status_moved';
        v_type := 'task_updated';
      end if;
    elsif new.status = 'done' and v_type = 'task_updated' then
      v_type := 'task_completed';
    end if;
  end if;

  if coalesce(new.bullet_points, '[]'::jsonb) is distinct from coalesce(old.bullet_points, '[]'::jsonb) then
    v_labels := array_append(v_labels, 'bullet points');
    if v_primary_key is null then
      v_primary_key := 'bullets';
      v_type := 'task_updated';
      v_target_tab := 'bullets';
      v_target_section := 'bullets';
    end if;
  end if;

  if coalesce(new.images, '[]'::jsonb) is distinct from coalesce(old.images, '[]'::jsonb) then
    v_labels := array_append(v_labels, 'images');
    if v_primary_key is null then
      v_primary_key := 'images';
      v_type := 'task_updated';
      v_target_tab := 'media';
      v_target_section := 'images';
    end if;
  end if;

  if coalesce(new.links, '[]'::jsonb) is distinct from coalesce(old.links, '[]'::jsonb) then
    v_labels := array_append(v_labels, 'links');
    if v_primary_key is null then
      v_primary_key := 'links';
      v_type := 'task_updated';
      v_target_tab := 'media';
      v_target_section := 'links';
    end if;
  end if;

  if new.start_date is distinct from old.start_date or new.end_date is distinct from old.end_date then
    v_labels := array_append(v_labels, 'dates');
    if v_primary_key is null then
      v_primary_key := 'dates';
      v_type := 'task_updated';
      v_target_tab := 'overview';
      v_target_section := 'dates';
    end if;
  end if;

  if coalesce(new.notes, '') is distinct from coalesce(old.notes, '') then
    v_labels := array_append(v_labels, 'notes');
    if v_primary_key is null then
      v_primary_key := 'notes';
      v_type := 'task_updated';
      v_target_tab := 'overview';
      v_target_section := 'notes';
    end if;
  end if;

  if coalesce(new.tags, '{}'::text[]) is distinct from coalesce(old.tags, '{}'::text[]) then
    v_labels := array_append(v_labels, 'tags');
    if v_primary_key is null then
      v_primary_key := 'tags';
      v_type := 'task_updated';
      v_target_tab := 'plan';
      v_target_section := 'tags';
    end if;
  end if;

  if new.priority is distinct from old.priority then
    v_labels := array_append(v_labels, 'priority');
    if v_primary_key is null then
      v_primary_key := 'priority';
      v_type := 'task_updated';
      v_target_tab := 'overview';
      v_target_section := 'priority';
    end if;
  end if;

  if new.title is distinct from old.title then
    v_labels := array_append(v_labels, 'title');
    if v_primary_key is null then
      v_primary_key := 'title';
      v_type := 'task_updated';
      v_target_tab := 'overview';
      v_target_section := 'title';
    end if;
  end if;

  if new.recurrence_rule is distinct from old.recurrence_rule then
    v_labels := array_append(v_labels, 'recurrence');
    if v_primary_key is null then
      v_primary_key := 'recurrence';
      v_type := 'task_updated';
      v_target_tab := 'plan';
      v_target_section := 'recurrence';
    end if;
  end if;

  if new.project_id is distinct from old.project_id then
    v_labels := array_append(v_labels, 'project');
    if v_primary_key is null then
      v_primary_key := 'project';
      v_type := 'task_updated';
      v_target_tab := 'plan';
      v_target_section := 'project';
    end if;
  end if;

  -- Ignore pure position / previous_status / previous_position / timestamp updates
  v_count := coalesce(array_length(v_labels, 1), 0);
  if v_count = 0 then
    return new;
  end if;

  v_status_label := case new.status
    when 'todo' then 'To Do'
    when 'in_progress' then 'In Progress'
    when 'done' then 'Done'
    else coalesce(new.status, '')
  end;

  v_priority_label := case new.priority
    when 'high' then 'High'
    when 'medium' then 'Medium'
    when 'low' then 'Low'
    else coalesce(new.priority, '')
  end;

  if v_count = 1 then
    case v_primary_key
      when 'blocked' then
        v_msg := 'Task blocked: "' || new.title || '"';
        if nullif(trim(coalesce(new.blocked_reason, '')), '') is not null then
          v_msg := v_msg || ' — ' || trim(new.blocked_reason);
        end if;
      when 'unblocked' then
        v_msg := 'Task unblocked: "' || new.title || '"';
      when 'blocked_reason' then
        v_msg := 'Updated blocker reason on "' || new.title || '"';
      when 'collabNote' then
        v_msg := 'Updated collaborator note on "' || new.title || '"';
      when 'completed' then
        v_msg := 'Completed: "' || new.title || '"';
      when 'reopened' then
        v_msg := 'Reopened "' || new.title || '" to ' || v_status_label;
      when 'status_moved' then
        v_msg := 'Moved "' || new.title || '" to ' || v_status_label;
      when 'bullets' then
        v_msg := 'Updated bullet points on "' || new.title || '"';
      when 'images' then
        v_msg := 'Updated images on "' || new.title || '"';
      when 'links' then
        v_msg := 'Updated links on "' || new.title || '"';
      when 'dates' then
        v_msg := 'Updated dates on "' || new.title || '"';
      when 'notes' then
        v_msg := 'Updated notes on "' || new.title || '"';
      when 'tags' then
        v_msg := 'Updated tags on "' || new.title || '"';
      when 'priority' then
        v_msg := 'Changed priority to ' || v_priority_label || ' on "' || new.title || '"';
      when 'title' then
        v_msg := 'Renamed task to "' || new.title || '"';
      when 'recurrence' then
        v_msg := 'Updated recurrence on "' || new.title || '"';
      when 'project' then
        v_msg := 'Moved "' || new.title || '" to another project';
      else
        v_msg := 'Updated "' || new.title || '"';
    end case;
  else
    -- Build readable comma/and summary for multi-field saves
    if v_primary_key = 'blocked' then
      v_extra_labels := array_to_string(v_labels[2:v_count], ', ');
      v_msg := 'Task blocked: "' || new.title || '"';
      if nullif(trim(coalesce(new.blocked_reason, '')), '') is not null then
        v_msg := v_msg || ' — ' || trim(new.blocked_reason);
      end if;
      v_msg := v_msg || ' (also updated ' || v_extra_labels || ')';
    elsif v_primary_key = 'unblocked' then
      v_extra_labels := array_to_string(v_labels[2:v_count], ', ');
      v_msg := 'Task unblocked: "' || new.title || '" (also updated ' || v_extra_labels || ')';
    elsif new.status is distinct from old.status and new.status = 'done' then
      v_extra_labels := array_to_string(array_remove(v_labels, 'status'), ', ');
      v_msg := 'Completed "' || new.title || '" (updated ' || v_extra_labels || ')';
    elsif v_count = 2 then
      v_msg := 'Updated ' || v_labels[1] || ' and ' || v_labels[2] || ' on "' || new.title || '"';
    else
      v_msg := 'Updated ' || array_to_string(v_labels[1:(v_count - 1)], ', ') || ', and ' || v_labels[v_count] || ' on "' || new.title || '"';
    end if;
  end if;

  v_actor_email := lower(coalesce(
    nullif(trim(auth.jwt() ->> 'email'), ''),
    (select email from auth.users where id = v_actor_uid),
    ''
  ));

  insert into public.notifications (
    user_id, type, task_id, actor_email, message, target_tab, target_section
  )
  values (
    v_recipient_id,
    v_type,
    new.id,
    nullif(v_actor_email, ''),
    v_msg,
    v_target_tab,
    v_target_section
  );

  return new;
end;
$$;

drop trigger if exists trg_notify_on_task_changes on public.tasks;
create trigger trg_notify_on_task_changes
  after update on public.tasks
  for each row
  execute function public.notify_on_task_changes();

-- 6. Bidirectional checklist/subtask change trigger with 5-second batch coalescing
create or replace function public.notify_on_subtask_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_uid uuid := auth.uid();
  v_actor_email text;
  v_task_id uuid;
  v_task_owner uuid;
  v_assignee_email text;
  v_task_title text;
  v_task_created_at timestamptz;
  v_recipient_id uuid;
  v_existing_id uuid;
  v_msg text;
begin
  if v_actor_uid is null then
    return coalesce(new, old);
  end if;

  v_task_id := case when tg_op = 'DELETE' then old.task_id else new.task_id end;

  select user_id, assignee_email, title, created_at
  into v_task_owner, v_assignee_email, v_task_title, v_task_created_at
  from public.tasks
  where id = v_task_id;

  if v_task_owner is null then
    return coalesce(new, old);
  end if;

  -- Skip initial checklist inserts created alongside a brand-new task
  if tg_op = 'INSERT' and v_task_created_at > now() - interval '5 seconds' then
    return new;
  end if;

  -- Ignore no-op updates
  if tg_op = 'UPDATE'
     and new.title is not distinct from old.title
     and new.is_completed is not distinct from old.is_completed
     and new.position is not distinct from old.position
  then
    return new;
  end if;

  -- Resolve recipient bidirectionally
  if v_actor_uid is distinct from v_task_owner then
    v_recipient_id := v_task_owner;
  elsif nullif(trim(coalesce(v_assignee_email, '')), '') is not null then
    select id into v_recipient_id
    from auth.users
    where lower(email) = lower(trim(v_assignee_email))
    limit 1;
  end if;

  if v_recipient_id is null or v_recipient_id = v_actor_uid then
    return coalesce(new, old);
  end if;

  v_actor_email := lower(coalesce(
    nullif(trim(auth.jwt() ->> 'email'), ''),
    (select email from auth.users where id = v_actor_uid),
    ''
  ));

  -- Coalesce rapid batch checklist edits into a single notification row
  select id into v_existing_id
  from public.notifications
  where user_id = v_recipient_id
    and task_id = v_task_id
    and type = 'subtask_updated'
    and read_at is null
    and coalesce(actor_email, '') = v_actor_email
    and created_at > now() - interval '5 seconds'
  order by created_at desc
  limit 1;

  if v_existing_id is not null then
    update public.notifications
    set message = 'Updated checklist on "' || v_task_title || '"'
    where id = v_existing_id;
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    v_msg := 'Added checklist item "' || new.title || '" on "' || v_task_title || '"';
  elsif tg_op = 'DELETE' then
    v_msg := 'Removed checklist item "' || old.title || '" on "' || v_task_title || '"';
  elsif new.is_completed is distinct from old.is_completed then
    if new.is_completed then
      v_msg := 'Checked off "' || new.title || '" on "' || v_task_title || '"';
    else
      v_msg := 'Unchecked "' || new.title || '" on "' || v_task_title || '"';
    end if;
  elsif new.title is distinct from old.title then
    v_msg := 'Renamed checklist item to "' || new.title || '" on "' || v_task_title || '"';
  else
    v_msg := 'Reordered checklist on "' || v_task_title || '"';
  end if;

  insert into public.notifications (
    user_id, type, task_id, actor_email, message, target_tab, target_section
  )
  values (
    v_recipient_id,
    'subtask_updated',
    v_task_id,
    nullif(v_actor_email, ''),
    v_msg,
    'checklist',
    'checklist'
  );

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_notify_on_subtask_change on public.task_subtasks;
create trigger trg_notify_on_subtask_change
  after insert or update or delete on public.task_subtasks
  for each row
  execute function public.notify_on_subtask_change();
