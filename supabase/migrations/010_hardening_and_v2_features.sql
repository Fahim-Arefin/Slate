-- Slate v12: Security & integrity hardening + v2 features
-- (subtasks, comments, in-app notifications, templates, attachments storage, email actor cap)

-- ============================================================================
-- A. SECURITY & INTEGRITY HARDENING
-- ============================================================================

-- 1. public.tasks new columns and CHECK constraints
alter table public.tasks
  add column if not exists tags text[] not null default '{}',
  add column if not exists is_blocked boolean not null default false,
  add column if not exists blocked_reason text not null default '',
  add column if not exists links jsonb not null default '[]'::jsonb,
  add column if not exists images jsonb not null default '[]'::jsonb,
  add column if not exists recurrence_rule text,
  add column if not exists recurrence_spawned_at timestamptz;

alter table public.tasks
  drop constraint if exists tasks_position_finite,
  drop constraint if exists tasks_title_len,
  drop constraint if exists tasks_notes_len,
  drop constraint if exists tasks_collab_note_len,
  drop constraint if exists tasks_tags_limit,
  drop constraint if exists tasks_blocked_reason_len,
  drop constraint if exists tasks_links_valid,
  drop constraint if exists tasks_images_valid,
  drop constraint if exists tasks_recurrence_rule_valid;

alter table public.tasks
  add constraint tasks_position_finite
    check (position = position and position > '-infinity'::float8 and position < 'infinity'::float8),
  add constraint tasks_title_len
    check (char_length(title) <= 200),
  add constraint tasks_notes_len
    check (notes is null or char_length(notes) <= 10000),
  add constraint tasks_collab_note_len
    check (collaborator_note is null or char_length(collaborator_note) <= 10000),
  add constraint tasks_tags_limit
    check (cardinality(tags) <= 8),
  add constraint tasks_blocked_reason_len
    check (char_length(blocked_reason) <= 300),
  add constraint tasks_links_valid
    check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 5),
  add constraint tasks_images_valid
    check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 3),
  add constraint tasks_recurrence_rule_valid
    check (recurrence_rule is null or recurrence_rule in ('daily', 'weekdays', 'weekly', 'monthly'));

-- 2. Harden enforce_task_update_permissions() (BEFORE UPDATE ON public.tasks)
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

-- 3. Harden enforce_max_three_projects() + BEFORE UPDATE trigger on public.projects
create or replace function public.enforce_max_three_projects()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  project_count integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('projects_limit:' || new.owner_id::text)
  );

  select count(*) into project_count
  from public.projects
  where owner_id = new.owner_id;

  if project_count >= 3 then
    raise exception 'You can create at most 3 projects.'
      using errcode = 'P0001';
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

drop trigger if exists trg_enforce_max_three_projects on public.projects;
create trigger trg_enforce_max_three_projects
  before insert on public.projects
  for each row
  execute function public.enforce_max_three_projects();

create or replace function public.enforce_project_update_integrity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'Project ownership (owner_id) cannot be changed.'
      using errcode = '42501';
  end if;

  if coalesce(auth.role(), '') = 'authenticated' then
    new.owner_email := lower(coalesce(trim(auth.jwt() ->> 'email'), ''));
  else
    new.owner_email := lower(trim(coalesce(new.owner_email, old.owner_email, '')));
  end if;

  new.name := trim(new.name);
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_enforce_project_update_integrity on public.projects;
create trigger trg_enforce_project_update_integrity
  before update on public.projects
  for each row
  execute function public.enforce_project_update_integrity();

-- 4. Collaborator removal auto-unassign (AFTER DELETE ON public.collaborators)
create or replace function public.unassign_tasks_on_collaborator_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tasks
  set
    assignee_email = null,
    assignee_name = null,
    assignee_id = null
  where user_id = old.owner_id
    and assignee_email is not null
    and lower(assignee_email) = lower(old.email);

  return old;
end;
$$;

drop trigger if exists unassign_tasks_on_collaborator_delete on public.collaborators;
create trigger unassign_tasks_on_collaborator_delete
  after delete on public.collaborators
  for each row
  execute function public.unassign_tasks_on_collaborator_delete();

-- ============================================================================
-- B. NEW V2 TABLES, RLS, TRIGGERS, REALTIME & STORAGE
-- ============================================================================

-- 5. public.task_subtasks
create table if not exists public.task_subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200 and char_length(trim(title)) > 0),
  is_completed boolean not null default false,
  position double precision not null default 1000
    check (position = position and position > '-infinity'::float8 and position < 'infinity'::float8),
  created_at timestamptz not null default now()
);

create index if not exists task_subtasks_task_pos_idx
  on public.task_subtasks (task_id, position);

alter table public.task_subtasks enable row level security;

drop policy if exists "Task owner, assignee, or admins view subtasks" on public.task_subtasks;
create policy "Task owner, assignee, or admins view subtasks"
  on public.task_subtasks
  for select
  to authenticated
  using (
    public.get_my_role() in ('super_admin', 'admin')
    or exists (
      select 1
      from public.tasks t
      where t.id = task_id
        and (
          t.user_id = (select auth.uid())
          or (
            t.assignee_email is not null
            and nullif(trim((select auth.jwt() ->> 'email')), '') is not null
            and lower(t.assignee_email) = lower(trim((select auth.jwt() ->> 'email')))
          )
        )
    )
  );

drop policy if exists "Task owner inserts subtasks" on public.task_subtasks;
create policy "Task owner inserts subtasks"
  on public.task_subtasks
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.tasks t
      where t.id = task_id
        and t.user_id = (select auth.uid())
    )
  );

drop policy if exists "Task owner or assignee updates subtasks" on public.task_subtasks;
create policy "Task owner or assignee updates subtasks"
  on public.task_subtasks
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.tasks t
      where t.id = task_id
        and (
          t.user_id = (select auth.uid())
          or (
            t.assignee_email is not null
            and nullif(trim((select auth.jwt() ->> 'email')), '') is not null
            and lower(t.assignee_email) = lower(trim((select auth.jwt() ->> 'email')))
          )
        )
    )
  )
  with check (
    exists (
      select 1
      from public.tasks t
      where t.id = task_id
        and (
          t.user_id = (select auth.uid())
          or (
            t.assignee_email is not null
            and nullif(trim((select auth.jwt() ->> 'email')), '') is not null
            and lower(t.assignee_email) = lower(trim((select auth.jwt() ->> 'email')))
          )
        )
    )
  );

drop policy if exists "Task owner deletes subtasks" on public.task_subtasks;
create policy "Task owner deletes subtasks"
  on public.task_subtasks
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.tasks t
      where t.id = task_id
        and t.user_id = (select auth.uid())
    )
  );

create or replace function public.enforce_subtask_update_permissions()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller_role text := coalesce(auth.role(), '');
  caller_uid uuid := auth.uid();
  task_owner_id uuid;
begin
  if caller_role <> 'authenticated' then
    return new;
  end if;

  if new.id is distinct from old.id or new.task_id is distinct from old.task_id then
    raise exception 'Subtask identity (id, task_id) cannot be changed.'
      using errcode = '42501';
  end if;

  select user_id into task_owner_id
  from public.tasks
  where id = old.task_id;

  if caller_uid is distinct from task_owner_id then
    if new.title is distinct from old.title
       or new.position is distinct from old.position
       or new.created_at is distinct from old.created_at
    then
      raise exception 'Collaborators can only toggle subtask completion.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_subtask_update_permissions on public.task_subtasks;
create trigger trg_enforce_subtask_update_permissions
  before update on public.task_subtasks
  for each row
  execute function public.enforce_subtask_update_permissions();

-- 6. public.task_comments
create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_email text not null,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists task_comments_task_created_idx
  on public.task_comments (task_id, created_at);

alter table public.task_comments enable row level security;

drop policy if exists "Task owner or assignee views comments" on public.task_comments;
create policy "Task owner or assignee views comments"
  on public.task_comments
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.tasks t
      where t.id = task_id
        and (
          t.user_id = (select auth.uid())
          or (
            t.assignee_email is not null
            and nullif(trim((select auth.jwt() ->> 'email')), '') is not null
            and lower(t.assignee_email) = lower(trim((select auth.jwt() ->> 'email')))
          )
        )
    )
  );

drop policy if exists "Task owner or assignee inserts comments" on public.task_comments;
create policy "Task owner or assignee inserts comments"
  on public.task_comments
  for insert
  to authenticated
  with check (
    (select auth.uid()) = author_id
    and exists (
      select 1
      from public.tasks t
      where t.id = task_id
        and (
          t.user_id = (select auth.uid())
          or (
            t.assignee_email is not null
            and nullif(trim((select auth.jwt() ->> 'email')), '') is not null
            and lower(t.assignee_email) = lower(trim((select auth.jwt() ->> 'email')))
          )
        )
    )
  );

drop policy if exists "Comment author or task owner deletes comments" on public.task_comments;
create policy "Comment author or task owner deletes comments"
  on public.task_comments
  for delete
  to authenticated
  using (
    (select auth.uid()) = author_id
    or exists (
      select 1
      from public.tasks t
      where t.id = task_id
        and t.user_id = (select auth.uid())
    )
  );

create or replace function public.enforce_task_comment_author()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.author_id := auth.uid();
    new.author_email := lower(coalesce(nullif(trim(auth.jwt() ->> 'email'), ''), new.author_email, ''));
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_task_comment_author on public.task_comments;
create trigger trg_enforce_task_comment_author
  before insert on public.task_comments
  for each row
  execute function public.enforce_task_comment_author();

-- 7. public.notifications + SECURITY DEFINER triggers
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('task_assigned', 'task_completed', 'comment_added', 'task_blocked')),
  task_id uuid references public.tasks(id) on delete cascade,
  actor_email text,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications"
  on public.notifications
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read"
  on public.notifications
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own notifications" on public.notifications;
create policy "Users delete own notifications"
  on public.notifications
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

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

-- 7a. Notification trigger: AFTER INSERT ON public.task_comments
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
    insert into public.notifications (user_id, type, task_id, actor_email, message)
    values (
      v_recipient_id,
      'comment_added',
      new.task_id,
      new.author_email,
      'New comment on "' || v_task_title || '"'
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

-- 7b. Notification trigger: AFTER UPDATE OF is_blocked ON public.tasks
create or replace function public.notify_on_task_blocked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_uid uuid := auth.uid();
  v_actor_email text := lower(coalesce(trim(auth.jwt() ->> 'email'), ''));
  v_recipient_id uuid;
  v_msg text;
begin
  if not (new.is_blocked = true and old.is_blocked = false) then
    return new;
  end if;

  v_msg := 'Task blocked: "' || new.title || '"';
  if nullif(trim(coalesce(new.blocked_reason, '')), '') is not null then
    v_msg := v_msg || ' — ' || trim(new.blocked_reason);
  end if;

  if v_actor_uid is distinct from new.user_id then
    v_recipient_id := new.user_id;
  elsif nullif(trim(coalesce(new.assignee_email, '')), '') is not null then
    select id into v_recipient_id
    from auth.users
    where lower(email) = lower(trim(new.assignee_email))
    limit 1;
  end if;

  if v_recipient_id is not null and v_recipient_id is distinct from v_actor_uid then
    insert into public.notifications (user_id, type, task_id, actor_email, message)
    values (
      v_recipient_id,
      'task_blocked',
      new.id,
      nullif(v_actor_email, ''),
      v_msg
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_on_task_blocked on public.tasks;
create trigger trg_notify_on_task_blocked
  after update of is_blocked on public.tasks
  for each row
  when (new.is_blocked = true and old.is_blocked = false)
  execute function public.notify_on_task_blocked();

-- 7c. Notification trigger: AFTER INSERT OR UPDATE OF assignee_email ON public.tasks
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

    insert into public.notifications (user_id, type, task_id, actor_email, message)
    values (
      v_recipient_id,
      'task_assigned',
      new.id,
      nullif(v_actor_email, ''),
      'Assigned to you: "' || new.title || '"'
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

-- 7d. Notification trigger: AFTER UPDATE OF status ON public.tasks
create or replace function public.notify_on_task_completed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_uid uuid := auth.uid();
  v_actor_email text := lower(coalesce(trim(auth.jwt() ->> 'email'), ''));
begin
  if new.status = 'done'
     and old.status is distinct from 'done'
     and v_actor_uid is not null
     and v_actor_uid is distinct from new.user_id
  then
    insert into public.notifications (user_id, type, task_id, actor_email, message)
    values (
      new.user_id,
      'task_completed',
      new.id,
      nullif(v_actor_email, ''),
      'Completed: "' || new.title || '"'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_on_task_completed on public.tasks;
create trigger trg_notify_on_task_completed
  after update of status on public.tasks
  for each row
  when (new.status = 'done' and old.status is distinct from 'done')
  execute function public.notify_on_task_completed();

-- 8. public.task_templates
create table if not exists public.task_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  title text not null check (char_length(trim(title)) between 1 and 200),
  notes text not null default '' check (char_length(notes) <= 5000),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  tags text[] not null default '{}' check (cardinality(tags) <= 8),
  checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array'),
  created_at timestamptz not null default now()
);

create index if not exists task_templates_user_id_idx
  on public.task_templates (user_id, created_at desc);

alter table public.task_templates enable row level security;

drop policy if exists "Users manage their own task templates" on public.task_templates;
create policy "Users manage their own task templates"
  on public.task_templates
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.enforce_max_ten_templates()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  template_count integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('templates_limit:' || new.user_id::text)
  );

  select count(*) into template_count
  from public.task_templates
  where user_id = new.user_id;

  if template_count >= 10 then
    raise exception 'You can create at most 10 task templates.'
      using errcode = 'P0001';
  end if;

  new.name := trim(new.name);
  new.title := trim(new.title);
  return new;
end;
$$;

drop trigger if exists trg_enforce_max_ten_templates on public.task_templates;
create trigger trg_enforce_max_ten_templates
  before insert on public.task_templates
  for each row
  execute function public.enforce_max_ten_templates();

-- 9. Add task_subtasks, task_comments, notifications to supabase_realtime publication
do $$
begin
  begin
    alter publication supabase_realtime add table public.task_subtasks;
  exception when duplicate_object then
    null;
  end;

  begin
    alter publication supabase_realtime add table public.task_comments;
  exception when duplicate_object then
    null;
  end;

  begin
    alter publication supabase_realtime add table public.notifications;
  exception when duplicate_object then
    null;
  end;
end
$$;

-- 10. Private Supabase Storage bucket `task-attachments` + RLS policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'task-attachments',
  'task-attachments',
  false,
  1048576,
  array['image/webp', 'image/png', 'image/jpeg', 'image/gif']
)
on conflict (id) do nothing;

drop policy if exists "Task owner or assignee reads task attachments" on storage.objects;
create policy "Task owner or assignee reads task attachments"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'task-attachments'
    and exists (
      select 1
      from public.tasks t
      where t.id::text = (storage.foldername(name))[1]
        and (
          t.user_id = (select auth.uid())
          or (
            t.assignee_email is not null
            and nullif(trim((select auth.jwt() ->> 'email')), '') is not null
            and lower(t.assignee_email) = lower(trim((select auth.jwt() ->> 'email')))
          )
        )
    )
  );

drop policy if exists "Task owner uploads task attachments" on storage.objects;
create policy "Task owner uploads task attachments"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'task-attachments'
    and exists (
      select 1
      from public.tasks t
      where t.id::text = (storage.foldername(name))[1]
        and t.user_id = (select auth.uid())
    )
  );

drop policy if exists "Task owner deletes task attachments" on storage.objects;
create policy "Task owner deletes task attachments"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'task-attachments'
    and exists (
      select 1
      from public.tasks t
      where t.id::text = (storage.foldername(name))[1]
        and t.user_id = (select auth.uid())
    )
  );

-- 11. Add email_logs.actor_id + index for per-user daily email cap
alter table public.email_logs
  add column if not exists actor_id uuid references auth.users(id) on delete set null;

create index if not exists email_logs_actor_created_idx
  on public.email_logs (actor_id, created_at desc);
