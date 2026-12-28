-- 017_admin_v2_viewer_and_audit.sql
-- Slate Admin Console v2:
-- 1. Read-only `viewer` role & RLS policies (including storage SELECT/DELETE boundaries)
-- 2. Enriched `activity_logs` columns, indexes, backfill & Realtime publication
-- 3. Comprehensive Tier 1 audit triggers across 8 tables with field-level diffs
-- 4. Tier 2 client event logger (`log_client_activity`)
-- 5. Enriched admin RPCs (`admin_get_users_enriched`, `admin_get_projects_enriched`,
--    `admin_get_storage_details`, `admin_set_user_role`, `admin_prune_activity_logs`)

-- ============================================================================
-- 1. READ-ONLY `viewer` ROLE & RLS UPDATES
-- ============================================================================
alter table public.user_roles
  drop constraint if exists user_roles_role_check;

alter table public.user_roles
  add constraint user_roles_role_check
  check (role in ('super_admin', 'admin', 'viewer', 'user'));

-- user_roles SELECT
drop policy if exists "Users read own role or admins read all" on public.user_roles;
create policy "Users read own role or admins read all"
  on public.user_roles
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or public.get_my_role() in ('super_admin', 'admin', 'viewer')
  );

-- activity_logs SELECT
drop policy if exists "Admins read all activity logs and users read own" on public.activity_logs;
create policy "Admins read all activity logs and users read own"
  on public.activity_logs
  for select
  to authenticated
  using (
    (select auth.uid()) = actor_id
    or public.get_my_role() in ('super_admin', 'admin', 'viewer')
  );

-- email_logs SELECT
drop policy if exists "Admins read email logs" on public.email_logs;
create policy "Admins read email logs"
  on public.email_logs
  for select
  to authenticated
  using (public.get_my_role() in ('super_admin', 'admin', 'viewer'));

-- task_subtasks SELECT (preserve owner/assignee access while adding viewer)
drop policy if exists "Task owner, assignee, or admins view subtasks" on public.task_subtasks;
create policy "Task owner, assignee, or admins view subtasks"
  on public.task_subtasks
  for select
  to authenticated
  using (
    public.get_my_role() in ('super_admin', 'admin', 'viewer')
    or exists (
      select 1
      from public.tasks t
      where t.id = task_subtasks.task_id
        and (
          t.user_id = (select auth.uid())
          or lower(coalesce(t.assignee_email, '')) = lower(coalesce((select auth.jwt() ->> 'email'), ''))
        )
    )
  );

-- storage.objects SELECT for admins & viewers
drop policy if exists "Admins and viewers read storage objects" on storage.objects;
create policy "Admins and viewers read storage objects"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id in ('task-attachments', 'avatars')
    and public.get_my_role() in ('super_admin', 'admin', 'viewer')
  );

-- storage.objects DELETE for admins only (explicitly excludes viewer)
drop policy if exists "Admins delete storage objects" on storage.objects;
create policy "Admins delete storage objects"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id in ('task-attachments', 'avatars')
    and public.get_my_role() in ('super_admin', 'admin')
  );

-- ============================================================================
-- 2. ACTIVITY_LOGS & EMAIL_LOGS ENRICHMENT, BACKFILL, INDEXES & REALTIME
-- ============================================================================
alter table public.activity_logs
  add column if not exists project_id uuid,
  add column if not exists target_email text,
  add column if not exists category text;

update public.activity_logs
set
  category = coalesce(
    category,
    case
      when action like 'admin_%' then 'admin'
      when action like 'auth_%' then 'auth'
      when action like 'subtask_%' then 'checklists'
      when action like 'comment_%' then 'comments'
      when action like 'template_%' then 'templates'
      when action like 'profile_%' or action = 'notification_prefs_updated' then 'profile'
      when action like 'project_%' then 'projects'
      when action = 'collaborator_note_updated' then 'tasks'
      when action like 'collaborator_%' then 'collaborators'
      when action like 'task_%' then 'tasks'
      else 'tasks'
    end
  ),
  target_email = coalesce(
    target_email,
    nullif(lower(trim(coalesce(details ->> 'target_email', ''))), ''),
    nullif(lower(trim(coalesce(details ->> 'assignee_email', ''))), ''),
    nullif(lower(trim(coalesce(details ->> 'email', ''))), '')
  )
where category is null
   or (
     target_email is null
     and coalesce(
       nullif(trim(coalesce(details ->> 'target_email', '')), ''),
       nullif(trim(coalesce(details ->> 'assignee_email', '')), ''),
       nullif(trim(coalesce(details ->> 'email', '')), '')
     ) is not null
   );

create index if not exists activity_logs_actor_email_created_idx
  on public.activity_logs (lower(actor_email), created_at desc);

create index if not exists activity_logs_target_email_created_idx
  on public.activity_logs (lower(target_email), created_at desc)
  where target_email is not null;

create index if not exists activity_logs_project_id_created_idx
  on public.activity_logs (project_id, created_at desc)
  where project_id is not null;

create index if not exists activity_logs_action_created_idx
  on public.activity_logs (action, created_at desc);

create index if not exists activity_logs_category_created_idx
  on public.activity_logs (category, created_at desc);

create index if not exists activity_logs_actor_role_created_idx
  on public.activity_logs (actor_role, created_at desc);

create index if not exists email_logs_recipient_created_idx
  on public.email_logs (lower(recipient_email), created_at desc);

create index if not exists email_logs_kind_status_created_idx
  on public.email_logs (kind, status, created_at desc);

-- Ensure activity_logs is in supabase_realtime publication
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'activity_logs'
  ) then
    alter publication supabase_realtime add table public.activity_logs;
  end if;
end;
$$;

-- ============================================================================
-- 3. COMPREHENSIVE TIER 1 AUDIT TRIGGER FUNCTION
-- ============================================================================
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
  v_project_id uuid := null;
  v_project_name text := null;
  v_target_email text := null;
  v_category text := null;
  v_details jsonb := '{}'::jsonb;
  v_changes jsonb := '{}'::jsonb;
  v_changed_fields text[] := array[]::text[];
  v_task_title text := null;
  v_task_owner_id uuid := null;
  v_task_assignee_email text := null;
  v_owner_email text := null;
  v_old_proj_name text := null;
  v_new_proj_name text := null;
  v_old_count integer := 0;
  v_new_count integer := 0;
begin
  -- Skip system/service_role updates (Edge Functions log explicitly)
  if v_actor_id is null then
    return coalesce(new, old);
  end if;

  select role into v_actor_role
  from public.user_roles
  where user_id = v_actor_id;
  v_actor_role := coalesce(v_actor_role, 'user');

  -- -------------------- TASKS --------------------
  if tg_table_name = 'tasks' then
    v_category := 'tasks';
    if tg_op = 'INSERT' then
      v_action := 'task_created';
      v_entity_id := new.id::text;
      v_project_id := new.project_id;
      if new.project_id is not null then
        select name into v_project_name from public.projects where id = new.project_id;
      end if;
      v_target_email := nullif(lower(trim(coalesce(new.assignee_email, ''))), '');
      v_details := jsonb_build_object(
        'title', new.title,
        'status', new.status,
        'priority', new.priority,
        'project_name', coalesce(v_project_name, ''),
        'assignee_email', coalesce(v_target_email, ''),
        'start_date', new.start_date,
        'end_date', new.end_date,
        'is_blocked', coalesce(new.is_blocked, false),
        'recurrence_rule', new.recurrence_rule
      );

    elsif tg_op = 'DELETE' then
      v_action := 'task_deleted';
      v_entity_id := old.id::text;
      v_project_id := old.project_id;
      if old.project_id is not null then
        select name into v_project_name from public.projects where id = old.project_id;
      end if;
      v_target_email := nullif(lower(trim(coalesce(old.assignee_email, ''))), '');
      v_details := jsonb_build_object(
        'title', old.title,
        'status', old.status,
        'priority', old.priority,
        'project_name', coalesce(v_project_name, ''),
        'assignee_email', coalesce(v_target_email, '')
      );

    elsif tg_op = 'UPDATE' then
      v_entity_id := new.id::text;
      v_project_id := coalesce(new.project_id, old.project_id);

      -- Build granular diff (ignore position / server notification stamps)
      if new.title is distinct from old.title then
        v_changed_fields := array_append(v_changed_fields, 'title');
        v_changes := v_changes || jsonb_build_object('title', jsonb_build_object('from', old.title, 'to', new.title));
      end if;
      if new.notes is distinct from old.notes then
        v_changed_fields := array_append(v_changed_fields, 'notes');
        v_changes := v_changes || jsonb_build_object('notes', jsonb_build_object('from', left(coalesce(old.notes, ''), 140), 'to', left(coalesce(new.notes, ''), 140)));
      end if;
      if new.status is distinct from old.status then
        v_changed_fields := array_append(v_changed_fields, 'status');
        v_changes := v_changes || jsonb_build_object('status', jsonb_build_object('from', old.status, 'to', new.status));
      end if;
      if new.priority is distinct from old.priority then
        v_changed_fields := array_append(v_changed_fields, 'priority');
        v_changes := v_changes || jsonb_build_object('priority', jsonb_build_object('from', old.priority, 'to', new.priority));
      end if;
      if new.start_date is distinct from old.start_date then
        v_changed_fields := array_append(v_changed_fields, 'start_date');
        v_changes := v_changes || jsonb_build_object('start_date', jsonb_build_object('from', old.start_date, 'to', new.start_date));
      end if;
      if new.end_date is distinct from old.end_date then
        v_changed_fields := array_append(v_changed_fields, 'end_date');
        v_changes := v_changes || jsonb_build_object('end_date', jsonb_build_object('from', old.end_date, 'to', new.end_date));
      end if;
      if lower(coalesce(new.assignee_email, '')) is distinct from lower(coalesce(old.assignee_email, '')) then
        v_changed_fields := array_append(v_changed_fields, 'assignee_email');
        v_changes := v_changes || jsonb_build_object(
          'assignee_email',
          jsonb_build_object('from', nullif(lower(trim(coalesce(old.assignee_email, ''))), ''), 'to', nullif(lower(trim(coalesce(new.assignee_email, ''))), ''))
        );
      end if;
      if new.collaborator_note is distinct from old.collaborator_note then
        v_changed_fields := array_append(v_changed_fields, 'collaborator_note');
        v_changes := v_changes || jsonb_build_object(
          'collaborator_note',
          jsonb_build_object('from', left(coalesce(old.collaborator_note, ''), 140), 'to', left(coalesce(new.collaborator_note, ''), 140))
        );
      end if;
      if new.project_id is distinct from old.project_id then
        if old.project_id is not null then
          select name into v_old_proj_name from public.projects where id = old.project_id;
        end if;
        if new.project_id is not null then
          select name into v_new_proj_name from public.projects where id = new.project_id;
        end if;
        v_changed_fields := array_append(v_changed_fields, 'project_id');
        v_changes := v_changes || jsonb_build_object(
          'project',
          jsonb_build_object('from', coalesce(v_old_proj_name, ''), 'to', coalesce(v_new_proj_name, ''))
        );
      end if;
      if coalesce(new.tags, array[]::text[]) is distinct from coalesce(old.tags, array[]::text[]) then
        v_changed_fields := array_append(v_changed_fields, 'tags');
        v_changes := v_changes || jsonb_build_object('tags', jsonb_build_object('from', coalesce(old.tags, array[]::text[]), 'to', coalesce(new.tags, array[]::text[])));
      end if;
      if coalesce(new.is_blocked, false) is distinct from coalesce(old.is_blocked, false) then
        v_changed_fields := array_append(v_changed_fields, 'is_blocked');
        v_changes := v_changes || jsonb_build_object('is_blocked', jsonb_build_object('from', coalesce(old.is_blocked, false), 'to', coalesce(new.is_blocked, false)));
      end if;
      if coalesce(new.blocked_reason, '') is distinct from coalesce(old.blocked_reason, '') then
        v_changed_fields := array_append(v_changed_fields, 'blocked_reason');
        v_changes := v_changes || jsonb_build_object('blocked_reason', jsonb_build_object('from', left(coalesce(old.blocked_reason, ''), 140), 'to', left(coalesce(new.blocked_reason, ''), 140)));
      end if;
      if coalesce(new.bullet_points, '[]'::jsonb) is distinct from coalesce(old.bullet_points, '[]'::jsonb) then
        v_old_count := case when jsonb_typeof(old.bullet_points) = 'array' then jsonb_array_length(old.bullet_points) else 0 end;
        v_new_count := case when jsonb_typeof(new.bullet_points) = 'array' then jsonb_array_length(new.bullet_points) else 0 end;
        v_changed_fields := array_append(v_changed_fields, 'bullet_points');
        v_changes := v_changes || jsonb_build_object('bullet_points', jsonb_build_object('from', v_old_count || ' item(s)', 'to', v_new_count || ' item(s)'));
      end if;
      if coalesce(new.links, '[]'::jsonb) is distinct from coalesce(old.links, '[]'::jsonb) then
        v_old_count := case when jsonb_typeof(old.links) = 'array' then jsonb_array_length(old.links) else 0 end;
        v_new_count := case when jsonb_typeof(new.links) = 'array' then jsonb_array_length(new.links) else 0 end;
        v_changed_fields := array_append(v_changed_fields, 'links');
        v_changes := v_changes || jsonb_build_object('links', jsonb_build_object('from', v_old_count || ' link(s)', 'to', v_new_count || ' link(s)'));
      end if;
      if coalesce(new.images, '[]'::jsonb) is distinct from coalesce(old.images, '[]'::jsonb) then
        v_old_count := case when jsonb_typeof(old.images) = 'array' then jsonb_array_length(old.images) else 0 end;
        v_new_count := case when jsonb_typeof(new.images) = 'array' then jsonb_array_length(new.images) else 0 end;
        v_changed_fields := array_append(v_changed_fields, 'images');
        v_changes := v_changes || jsonb_build_object('images', jsonb_build_object('from', v_old_count || ' image(s)', 'to', v_new_count || ' image(s)'));
      end if;
      if new.recurrence_rule is distinct from old.recurrence_rule then
        v_changed_fields := array_append(v_changed_fields, 'recurrence_rule');
        v_changes := v_changes || jsonb_build_object('recurrence_rule', jsonb_build_object('from', old.recurrence_rule, 'to', new.recurrence_rule));
      end if;

      if array_length(v_changed_fields, 1) is null then
        return new;
      end if;

      if v_project_id is not null then
        select name into v_project_name from public.projects where id = v_project_id;
      end if;

      -- Pick primary semantic action
      if new.status is distinct from old.status then
        if new.status = 'done' then
          v_action := 'task_completed';
        elsif old.status = 'done' then
          v_action := 'task_reopened';
        else
          v_action := 'task_status_changed';
        end if;
      elsif coalesce(new.is_blocked, false) is distinct from coalesce(old.is_blocked, false) then
        v_action := case when new.is_blocked then 'task_blocked' else 'task_unblocked' end;
      elsif new.project_id is distinct from old.project_id then
        v_action := 'task_moved_project';
      elsif lower(coalesce(new.assignee_email, '')) is distinct from lower(coalesce(old.assignee_email, '')) then
        v_action := case
          when nullif(trim(coalesce(new.assignee_email, '')), '') is null then 'task_unassigned'
          else 'task_assigned'
        end;
      elsif new.collaborator_note is distinct from old.collaborator_note and array_length(v_changed_fields, 1) = 1 then
        v_action := 'collaborator_note_updated';
      else
        v_action := 'task_updated';
      end if;

      -- Determine target email: owner acting -> assignee; collaborator acting -> owner
      if v_actor_id = new.user_id then
        v_target_email := coalesce(
          nullif(lower(trim(coalesce(new.assignee_email, ''))), ''),
          nullif(lower(trim(coalesce(old.assignee_email, ''))), '')
        );
      else
        select lower(nullif(trim(coalesce(owner_email, '')), '')) into v_owner_email
        from public.projects
        where id = new.project_id;
        if v_owner_email is null then
          select lower(nullif(trim(coalesce(email, '')), '')) into v_owner_email
          from public.user_roles
          where user_id = new.user_id;
        end if;
        v_target_email := v_owner_email;
      end if;

      v_details := jsonb_build_object(
        'title', new.title,
        'project_name', coalesce(v_project_name, ''),
        'from_status', old.status,
        'to_status', new.status,
        'assignee_email', coalesce(nullif(lower(trim(coalesce(new.assignee_email, ''))), ''), ''),
        'blocked_reason', coalesce(new.blocked_reason, ''),
        'from_project', coalesce(v_old_proj_name, ''),
        'to_project', coalesce(v_new_proj_name, ''),
        'changed_fields', to_jsonb(v_changed_fields),
        'changes', v_changes
      );
    end if;

  -- -------------------- TASK SUBTASKS (CHECKLISTS) --------------------
  elsif tg_table_name = 'task_subtasks' then
    v_category := 'checklists';
    select t.title, t.project_id, t.user_id, t.assignee_email
      into v_task_title, v_project_id, v_task_owner_id, v_task_assignee_email
    from public.tasks t
    where t.id = coalesce(new.task_id, old.task_id);

    if v_project_id is not null then
      select name into v_project_name from public.projects where id = v_project_id;
    end if;

    if v_actor_id = v_task_owner_id then
      v_target_email := nullif(lower(trim(coalesce(v_task_assignee_email, ''))), '');
    elsif v_task_owner_id is not null then
      select lower(nullif(trim(coalesce(email, '')), '')) into v_target_email
      from public.user_roles
      where user_id = v_task_owner_id;
    end if;

    if tg_op = 'INSERT' then
      v_action := 'subtask_created';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object(
        'task_id', new.task_id,
        'task_title', coalesce(v_task_title, ''),
        'subtask_title', new.title,
        'project_name', coalesce(v_project_name, '')
      );
    elsif tg_op = 'DELETE' then
      v_action := 'subtask_deleted';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object(
        'task_id', old.task_id,
        'task_title', coalesce(v_task_title, ''),
        'subtask_title', old.title,
        'project_name', coalesce(v_project_name, '')
      );
    elsif tg_op = 'UPDATE' then
      if new.title is not distinct from old.title and new.is_completed is not distinct from old.is_completed then
        return new;
      end if;
      v_entity_id := new.id::text;
      if new.is_completed is distinct from old.is_completed then
        v_action := case when new.is_completed then 'subtask_completed' else 'subtask_reopened' end;
        v_changes := v_changes || jsonb_build_object('is_completed', jsonb_build_object('from', old.is_completed, 'to', new.is_completed));
      else
        v_action := 'subtask_updated';
      end if;
      if new.title is distinct from old.title then
        v_changes := v_changes || jsonb_build_object('title', jsonb_build_object('from', old.title, 'to', new.title));
      end if;
      v_details := jsonb_build_object(
        'task_id', new.task_id,
        'task_title', coalesce(v_task_title, ''),
        'subtask_title', new.title,
        'project_name', coalesce(v_project_name, ''),
        'changes', v_changes
      );
    end if;

  -- -------------------- TASK COMMENTS --------------------
  elsif tg_table_name = 'task_comments' then
    v_category := 'comments';
    select t.title, t.project_id, t.user_id, t.assignee_email
      into v_task_title, v_project_id, v_task_owner_id, v_task_assignee_email
    from public.tasks t
    where t.id = coalesce(new.task_id, old.task_id);

    if v_project_id is not null then
      select name into v_project_name from public.projects where id = v_project_id;
    end if;

    if v_actor_id = v_task_owner_id then
      v_target_email := nullif(lower(trim(coalesce(v_task_assignee_email, ''))), '');
    elsif v_task_owner_id is not null then
      select lower(nullif(trim(coalesce(email, '')), '')) into v_target_email
      from public.user_roles
      where user_id = v_task_owner_id;
    end if;

    if tg_op = 'INSERT' then
      v_action := 'comment_added';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object(
        'task_id', new.task_id,
        'task_title', coalesce(v_task_title, ''),
        'body_preview', left(coalesce(new.body, ''), 160),
        'project_name', coalesce(v_project_name, '')
      );
    elsif tg_op = 'DELETE' then
      v_action := 'comment_deleted';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object(
        'task_id', old.task_id,
        'task_title', coalesce(v_task_title, ''),
        'body_preview', left(coalesce(old.body, ''), 160),
        'project_name', coalesce(v_project_name, '')
      );
    else
      return coalesce(new, old);
    end if;

  -- -------------------- TASK TEMPLATES --------------------
  elsif tg_table_name = 'task_templates' then
    v_category := 'templates';
    if tg_op = 'INSERT' then
      v_action := 'template_created';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object('name', new.name, 'title', new.title);
    elsif tg_op = 'DELETE' then
      v_action := 'template_deleted';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object('name', old.name, 'title', old.title);
    elsif tg_op = 'UPDATE' then
      if new.name is not distinct from old.name
         and new.title is not distinct from old.title
         and new.notes is not distinct from old.notes
         and new.priority is not distinct from old.priority
         and coalesce(new.tags, array[]::text[]) is not distinct from coalesce(old.tags, array[]::text[])
         and coalesce(new.checklist, '[]'::jsonb) is not distinct from coalesce(old.checklist, '[]'::jsonb)
      then
        return new;
      end if;
      v_action := 'template_updated';
      v_entity_id := new.id::text;
      if new.name is distinct from old.name then
        v_changes := v_changes || jsonb_build_object('name', jsonb_build_object('from', old.name, 'to', new.name));
      end if;
      if new.title is distinct from old.title then
        v_changes := v_changes || jsonb_build_object('title', jsonb_build_object('from', old.title, 'to', new.title));
      end if;
      if new.priority is distinct from old.priority then
        v_changes := v_changes || jsonb_build_object('priority', jsonb_build_object('from', old.priority, 'to', new.priority));
      end if;
      if new.notes is distinct from old.notes then
        v_changes := v_changes || jsonb_build_object('notes', jsonb_build_object('from', left(coalesce(old.notes, ''), 100), 'to', left(coalesce(new.notes, ''), 100)));
      end if;
      v_details := jsonb_build_object('name', new.name, 'title', new.title, 'changes', v_changes);
    end if;

  -- -------------------- PROJECTS --------------------
  elsif tg_table_name = 'projects' then
    v_category := 'projects';
    v_project_id := coalesce(new.id, old.id);
    if tg_op = 'INSERT' then
      v_action := 'project_created';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object('name', new.name, 'project_name', new.name);
    elsif tg_op = 'UPDATE' then
      v_entity_id := new.id::text;
      if new.name is distinct from old.name then
        v_action := 'project_renamed';
        v_details := jsonb_build_object(
          'from', old.name,
          'to', new.name,
          'project_name', new.name,
          'changes', jsonb_build_object('name', jsonb_build_object('from', old.name, 'to', new.name))
        );
      elsif new.position is distinct from old.position then
        v_action := 'project_reordered';
        v_details := jsonb_build_object(
          'name', new.name,
          'project_name', new.name,
          'from_position', old.position,
          'to_position', new.position,
          'changes', jsonb_build_object('position', jsonb_build_object('from', old.position, 'to', new.position))
        );
      else
        return new;
      end if;
    elsif tg_op = 'DELETE' then
      v_action := 'project_deleted';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object('name', old.name, 'project_name', old.name);
    end if;

  -- -------------------- COLLABORATORS --------------------
  elsif tg_table_name = 'collaborators' then
    v_category := 'collaborators';
    v_target_email := lower(nullif(trim(coalesce(new.email, old.email, '')), ''));
    if tg_op = 'INSERT' then
      v_action := 'collaborator_added';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object('name', new.name, 'email', lower(new.email));
    elsif tg_op = 'UPDATE' then
      if new.name is not distinct from old.name and lower(new.email) is not distinct from lower(old.email) then
        return new;
      end if;
      v_action := 'collaborator_updated';
      v_entity_id := new.id::text;
      if new.name is distinct from old.name then
        v_changes := v_changes || jsonb_build_object('name', jsonb_build_object('from', old.name, 'to', new.name));
      end if;
      if lower(new.email) is distinct from lower(old.email) then
        v_changes := v_changes || jsonb_build_object('email', jsonb_build_object('from', lower(old.email), 'to', lower(new.email)));
      end if;
      v_details := jsonb_build_object('name', new.name, 'email', lower(new.email), 'changes', v_changes);
    elsif tg_op = 'DELETE' then
      v_action := 'collaborator_removed';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object('name', old.name, 'email', lower(old.email));
    end if;

  -- -------------------- USER PROFILES (AVATAR) --------------------
  elsif tg_table_name = 'user_profiles' then
    v_category := 'profile';
    if tg_op = 'INSERT' and nullif(trim(coalesce(new.avatar_url, '')), '') is not null then
      v_action := 'profile_avatar_updated';
      v_entity_id := new.user_id::text;
      v_details := jsonb_build_object('email', lower(new.email));
    elsif tg_op = 'UPDATE' and new.avatar_url is distinct from old.avatar_url then
      v_entity_id := new.user_id::text;
      v_action := case
        when nullif(trim(coalesce(new.avatar_url, '')), '') is null then 'profile_avatar_removed'
        else 'profile_avatar_updated'
      end;
      v_details := jsonb_build_object('email', lower(new.email));
    elsif tg_op = 'DELETE' and nullif(trim(coalesce(old.avatar_url, '')), '') is not null then
      v_action := 'profile_avatar_removed';
      v_entity_id := old.user_id::text;
      v_details := jsonb_build_object('email', lower(old.email));
    else
      return coalesce(new, old);
    end if;

  -- -------------------- USER NOTIFICATION PREFS --------------------
  elsif tg_table_name = 'user_notification_prefs' then
    v_category := 'profile';
    if tg_op = 'INSERT' then
      v_action := 'notification_prefs_updated';
      v_entity_id := new.user_id::text;
      v_details := jsonb_build_object('email_enabled', new.email_enabled, 'timezone', new.timezone);
    elsif tg_op = 'UPDATE' then
      if new.email_enabled is not distinct from old.email_enabled and new.timezone is not distinct from old.timezone then
        return new;
      end if;
      v_action := 'notification_prefs_updated';
      v_entity_id := new.user_id::text;
      if new.email_enabled is distinct from old.email_enabled then
        v_changes := v_changes || jsonb_build_object('email_enabled', jsonb_build_object('from', old.email_enabled, 'to', new.email_enabled));
      end if;
      if new.timezone is distinct from old.timezone then
        v_changes := v_changes || jsonb_build_object('timezone', jsonb_build_object('from', old.timezone, 'to', new.timezone));
      end if;
      v_details := jsonb_build_object('email_enabled', new.email_enabled, 'timezone', new.timezone, 'changes', v_changes);
    else
      return coalesce(new, old);
    end if;
  end if;

  if v_action is not null then
    insert into public.activity_logs (
      actor_id,
      actor_email,
      actor_role,
      action,
      entity_type,
      entity_id,
      project_id,
      target_email,
      category,
      details
    ) values (
      v_actor_id,
      v_actor_email,
      v_actor_role,
      v_action,
      tg_table_name,
      v_entity_id,
      v_project_id,
      v_target_email,
      v_category,
      v_details
    );
  end if;

  return coalesce(new, old);
end;
$$;

-- Attach triggers across all 8 tables
drop trigger if exists trg_log_tasks_activity on public.tasks;
create trigger trg_log_tasks_activity
  after insert or update or delete on public.tasks
  for each row execute function public.log_workspace_activity();

drop trigger if exists trg_log_subtasks_activity on public.task_subtasks;
create trigger trg_log_subtasks_activity
  after insert or update or delete on public.task_subtasks
  for each row execute function public.log_workspace_activity();

drop trigger if exists trg_log_comments_activity on public.task_comments;
create trigger trg_log_comments_activity
  after insert or delete on public.task_comments
  for each row execute function public.log_workspace_activity();

drop trigger if exists trg_log_templates_activity on public.task_templates;
create trigger trg_log_templates_activity
  after insert or update or delete on public.task_templates
  for each row execute function public.log_workspace_activity();

drop trigger if exists trg_log_projects_activity on public.projects;
create trigger trg_log_projects_activity
  after insert or update or delete on public.projects
  for each row execute function public.log_workspace_activity();

drop trigger if exists trg_log_collaborators_activity on public.collaborators;
create trigger trg_log_collaborators_activity
  after insert or update or delete on public.collaborators
  for each row execute function public.log_workspace_activity();

drop trigger if exists trg_log_profiles_activity on public.user_profiles;
create trigger trg_log_profiles_activity
  after insert or update or delete on public.user_profiles
  for each row execute function public.log_workspace_activity();

drop trigger if exists trg_log_notification_prefs_activity on public.user_notification_prefs;
create trigger trg_log_notification_prefs_activity
  after insert or update on public.user_notification_prefs
  for each row execute function public.log_workspace_activity();

-- ============================================================================
-- 4. TIER 2 CLIENT ACTIVITY LOGGER
-- ============================================================================
create or replace function public.log_client_activity(
  p_action text,
  p_entity_type text default 'auth',
  p_entity_id text default null,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_actor_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_actor_role text := 'user';
  v_category text;
  v_safe_action text := trim(coalesce(p_action, ''));
begin
  if v_actor_id is null then
    return;
  end if;

  if v_safe_action not in (
    'auth_signed_in',
    'auth_signed_out',
    'auth_signed_up',
    'auth_password_changed',
    'admin_console_opened',
    'admin_data_exported'
  ) then
    return;
  end if;

  select role into v_actor_role
  from public.user_roles
  where user_id = v_actor_id;
  v_actor_role := coalesce(v_actor_role, 'user');

  if v_safe_action in ('admin_console_opened', 'admin_data_exported')
     and v_actor_role not in ('super_admin', 'admin', 'viewer')
  then
    return;
  end if;

  v_category := case
    when v_safe_action like 'admin_%' then 'admin'
    else 'auth'
  end;

  insert into public.activity_logs (
    actor_id,
    actor_email,
    actor_role,
    action,
    entity_type,
    entity_id,
    category,
    details
  ) values (
    v_actor_id,
    v_actor_email,
    v_actor_role,
    v_safe_action,
    coalesce(nullif(trim(coalesce(p_entity_type, '')), ''), v_category),
    nullif(trim(coalesce(p_entity_id, '')), ''),
    v_category,
    case when jsonb_typeof(p_details) = 'object' then p_details else '{}'::jsonb end
  );
end;
$$;

grant execute on function public.log_client_activity(text, text, text, jsonb) to authenticated;

-- ============================================================================
-- 5. ENRICHED ADMIN RPCs
-- ============================================================================

-- 5a. admin_get_users_enriched()
create or replace function public.admin_get_users_enriched()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_caller_role text := public.get_my_role();
  v_default_limit integer := 3;
  v_today date := (now() at time zone 'utc')::date;
  v_users jsonb;
  v_summary jsonb;
  v_priority jsonb;
  v_trends jsonb;
  v_email_breakdown jsonb;
begin
  if v_caller_id is null or v_caller_role not in ('super_admin', 'admin', 'viewer') then
    raise exception 'Forbidden: Admin console access required.' using errcode = '42501';
  end if;

  select coalesce(
    (select (value #>> '{}')::integer from public.app_settings where key = 'default_project_limit'),
    3
  ) into v_default_limit;
  if v_default_limit < 1 then
    v_default_limit := 3;
  end if;

  with
  proj_counts as (
    select owner_id, count(*)::int as projects_count
    from public.projects
    group by owner_id
  ),
  collab_counts as (
    select owner_id, count(*)::int as collaborators_count
    from public.collaborators
    group by owner_id
  ),
  collab_proj_counts as (
    select lower(trim(assignee_email)) as email, count(distinct project_id)::int as collab_projects_count
    from public.tasks
    where assignee_email is not null and trim(assignee_email) <> '' and project_id is not null
    group by lower(trim(assignee_email))
  ),
  owned_task_stats as (
    select
      user_id,
      count(*)::int as tasks_owned,
      count(*) filter (where status = 'done')::int as tasks_done,
      count(*) filter (where status <> 'done' and end_date is not null and end_date < v_today)::int as tasks_overdue,
      count(*) filter (where status <> 'done' and coalesce(is_blocked, false))::int as tasks_blocked
    from public.tasks
    group by user_id
  ),
  assigned_task_stats as (
    select
      lower(trim(assignee_email)) as email,
      count(*)::int as tasks_assigned
    from public.tasks
    where assignee_email is not null and trim(assignee_email) <> ''
    group by lower(trim(assignee_email))
  ),
  storage_per_user as (
    select
      (string_to_array(o.name, '/'))[1] as folder_uid,
      sum(
        case
          when coalesce(o.metadata ->> 'size', '') ~ '^[0-9]+$' then (o.metadata ->> 'size')::bigint
          else 0::bigint
        end
      )::bigint as storage_bytes
    from storage.objects o
    where o.bucket_id in ('task-attachments', 'avatars')
      and (string_to_array(o.name, '/'))[1] is not null
    group by 1
  ),
  enriched_users as (
    select
      u.id,
      lower(coalesce(u.email, '')) as email,
      up.avatar_url,
      coalesce(ur.role, 'user') as role,
      (u.banned_until is not null and u.banned_until > now()) as is_banned,
      coalesce(u.raw_user_meta_data ->> 'ban_reason', '') as ban_reason,
      u.raw_user_meta_data ->> 'banned_at' as banned_at,
      (u.email_confirmed_at is not null) as email_confirmed,
      u.created_at,
      u.last_sign_in_at,
      coalesce(pc.projects_count, 0) as projects_count,
      ur.project_limit,
      coalesce(ur.project_limit, v_default_limit) as effective_project_limit,
      coalesce(ots.tasks_owned, 0) as tasks_owned,
      coalesce(ats.tasks_assigned, 0) as tasks_assigned,
      coalesce(ots.tasks_done, 0) as tasks_done,
      coalesce(ots.tasks_overdue, 0) as tasks_overdue,
      coalesce(ots.tasks_blocked, 0) as tasks_blocked,
      coalesce(cc.collaborators_count, 0) as collaborators_count,
      coalesce(cpc.collab_projects_count, 0) as collaborating_projects_count,
      coalesce(spu.storage_bytes, 0::bigint) as storage_bytes
    from auth.users u
    left join public.user_roles ur on ur.user_id = u.id
    left join public.user_profiles up on up.user_id = u.id
    left join proj_counts pc on pc.owner_id = u.id
    left join collab_counts cc on cc.owner_id = u.id
    left join collab_proj_counts cpc on cpc.email = lower(coalesce(u.email, ''))
    left join owned_task_stats ots on ots.user_id = u.id
    left join assigned_task_stats ats on ats.email = lower(coalesce(u.email, ''))
    left join storage_per_user spu on spu.folder_uid = u.id::text
  )
  select
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'email', email,
          'avatarUrl', avatar_url,
          'role', role,
          'isBanned', is_banned,
          'banReason', ban_reason,
          'bannedAt', banned_at,
          'emailConfirmed', email_confirmed,
          'createdAt', created_at,
          'lastSignInAt', last_sign_in_at,
          'projectsCount', projects_count,
          'projectLimit', project_limit,
          'effectiveProjectLimit', effective_project_limit,
          'tasksOwned', tasks_owned,
          'tasksAssigned', tasks_assigned,
          'tasksDone', tasks_done,
          'tasksOverdue', tasks_overdue,
          'tasksBlocked', tasks_blocked,
          'collaboratorsCount', collaborators_count,
          'collaboratingProjectsCount', collaborating_projects_count,
          'storageBytes', storage_bytes
        ) order by created_at desc
      ),
      '[]'::jsonb
    ),
    jsonb_build_object(
      'totalUsers', count(*)::int,
      'confirmedUsers', count(*) filter (where email_confirmed)::int,
      'unverifiedUsers', count(*) filter (where not email_confirmed)::int,
      'bannedUsers', count(*) filter (where is_banned)::int,
      'superAdmins', count(*) filter (where role = 'super_admin')::int,
      'admins', count(*) filter (where role = 'admin')::int,
      'viewers', count(*) filter (where role = 'viewer')::int,
      'regularUsers', count(*) filter (where role = 'user')::int,
      'usersAtProjectLimit', count(*) filter (where projects_count >= effective_project_limit)::int
    )
  into v_users, v_summary
  from enriched_users;

  -- Add workspace totals to summary + priority breakdown
  select
    v_summary || jsonb_build_object(
      'totalProjects', (select count(*)::int from public.projects),
      'defaultProjectLimit', v_default_limit,
      'totalCollaborators', (select count(*)::int from public.collaborators),
      'totalTasks', count(*)::int,
      'todoTasks', count(*) filter (where status = 'todo')::int,
      'inProgressTasks', count(*) filter (where status = 'in_progress')::int,
      'doneTasks', count(*) filter (where status = 'done')::int,
      'overdueTasks', count(*) filter (where status <> 'done' and end_date is not null and end_date < v_today)::int,
      'blockedTasks', count(*) filter (where status <> 'done' and coalesce(is_blocked, false))::int
    ),
    jsonb_build_object(
      'high', count(*) filter (where priority = 'high' and status <> 'done')::int,
      'medium', count(*) filter (where priority = 'medium' and status <> 'done')::int,
      'low', count(*) filter (where priority = 'low' and status <> 'done')::int,
      'blocked', count(*) filter (where coalesce(is_blocked, false) and status <> 'done')::int
    )
  into v_summary, v_priority
  from public.tasks;

  -- 30-day daily trends
  with
  days as (
    select generate_series(v_today - 29, v_today, interval '1 day')::date as day
  ),
  created_by_day as (
    select (created_at at time zone 'utc')::date as day, count(*)::int as cnt
    from public.tasks
    where created_at >= (v_today - 29)::timestamptz
    group by 1
  ),
  completed_by_day as (
    select (created_at at time zone 'utc')::date as day, count(*)::int as cnt
    from public.activity_logs
    where action = 'task_completed' and created_at >= (v_today - 29)::timestamptz
    group by 1
  ),
  active_by_day as (
    select (created_at at time zone 'utc')::date as day, count(distinct actor_id)::int as cnt
    from public.activity_logs
    where actor_id is not null and created_at >= (v_today - 29)::timestamptz
    group by 1
  ),
  emails_by_day as (
    select
      (created_at at time zone 'utc')::date as day,
      count(*) filter (where status = 'sent')::int as sent_cnt,
      count(*) filter (where status = 'failed')::int as failed_cnt
    from public.email_logs
    where created_at >= (v_today - 29)::timestamptz
    group by 1
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'date', to_char(d.day, 'YYYY-MM-DD'),
        'tasksCreated', coalesce(c.cnt, 0),
        'tasksCompleted', coalesce(cmp.cnt, 0),
        'activeUsers', coalesce(a.cnt, 0),
        'emailsSent', coalesce(e.sent_cnt, 0),
        'emailsFailed', coalesce(e.failed_cnt, 0)
      ) order by d.day asc
    ),
    '[]'::jsonb
  )
  into v_trends
  from days d
  left join created_by_day c on c.day = d.day
  left join completed_by_day cmp on cmp.day = d.day
  left join active_by_day a on a.day = d.day
  left join emails_by_day e on e.day = d.day;

  -- Email kind breakdown (7d & 30d)
  with
  d7_rows as (
    select
      kind,
      count(*) filter (where status = 'sent')::int as sent,
      count(*) filter (where status = 'failed')::int as failed
    from public.email_logs
    where created_at >= now() - interval '7 days'
    group by kind
  ),
  d30_rows as (
    select
      kind,
      count(*) filter (where status = 'sent')::int as sent,
      count(*) filter (where status = 'failed')::int as failed
    from public.email_logs
    where created_at >= now() - interval '30 days'
    group by kind
  )
  select jsonb_build_object(
    'd7', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'sent', sent, 'failed', failed) order by (sent + failed) desc) from d7_rows), '[]'::jsonb),
    'd30', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'sent', sent, 'failed', failed) order by (sent + failed) desc) from d30_rows), '[]'::jsonb)
  )
  into v_email_breakdown;

  return jsonb_build_object(
    'currentUser', jsonb_build_object('id', v_caller_id, 'email', v_caller_email, 'role', v_caller_role),
    'summary', v_summary,
    'users', v_users,
    'priorityBreakdown', v_priority,
    'trends', v_trends,
    'emailKindBreakdown', v_email_breakdown
  );
end;
$$;

grant execute on function public.admin_get_users_enriched() to authenticated;

-- 5b. admin_get_projects_enriched()
create or replace function public.admin_get_projects_enriched()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_caller_role text := public.get_my_role();
  v_today date := (now() at time zone 'utc')::date;
  v_projects jsonb;
begin
  if v_caller_id is null or v_caller_role not in ('super_admin', 'admin', 'viewer') then
    raise exception 'Forbidden: Admin console access required.' using errcode = '42501';
  end if;

  with
  proj_task_stats as (
    select
      t.project_id,
      count(*)::int as tasks_count,
      count(*) filter (where t.status = 'todo')::int as todo_count,
      count(*) filter (where t.status = 'in_progress')::int as in_progress_count,
      count(*) filter (where t.status = 'done')::int as done_count,
      count(*) filter (where t.status <> 'done' and t.end_date is not null and t.end_date < v_today)::int as overdue_count,
      count(*) filter (where t.status <> 'done' and coalesce(t.is_blocked, false))::int as blocked_count,
      sum(case when jsonb_typeof(t.images) = 'array' then jsonb_array_length(t.images) else 0 end)::int as attachments_count,
      max(t.updated_at) as max_task_updated_at
    from public.tasks t
    where t.project_id is not null
    group by t.project_id
  ),
  proj_comment_stats as (
    select
      t.project_id,
      count(tc.id)::int as comments_count,
      max(tc.created_at) as max_comment_at
    from public.task_comments tc
    join public.tasks t on t.id = tc.task_id
    where t.project_id is not null
    group by t.project_id
  ),
  proj_collabs as (
    select
      p.id as project_id,
      lower(trim(t.assignee_email)) as email,
      coalesce(
        nullif(max(trim(coalesce(c.name, ''))), ''),
        nullif(max(trim(coalesce(t.assignee_name, ''))), ''),
        ''
      ) as name,
      max(up.avatar_url) as avatar_url,
      count(t.id)::int as assigned_count
    from public.projects p
    join public.tasks t on t.project_id = p.id
    left join public.collaborators c
      on c.owner_id = p.owner_id and lower(trim(c.email)) = lower(trim(t.assignee_email))
    left join public.user_profiles up
      on lower(trim(up.email)) = lower(trim(t.assignee_email))
    where t.assignee_email is not null
      and trim(t.assignee_email) <> ''
      and lower(trim(t.assignee_email)) <> lower(trim(coalesce(p.owner_email, '')))
    group by p.id, lower(trim(t.assignee_email))
  ),
  proj_collab_json as (
    select
      project_id,
      jsonb_agg(
        jsonb_build_object(
          'email', email,
          'name', name,
          'avatarUrl', avatar_url,
          'assignedCount', assigned_count
        ) order by assigned_count desc, email asc
      ) as collaborators
    from proj_collabs
    group by project_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'name', p.name,
        'ownerId', p.owner_id,
        'ownerEmail', lower(coalesce(nullif(trim(p.owner_email), ''), u.email, '')),
        'tasksCount', coalesce(pts.tasks_count, 0),
        'todoCount', coalesce(pts.todo_count, 0),
        'inProgressCount', coalesce(pts.in_progress_count, 0),
        'doneCount', coalesce(pts.done_count, 0),
        'overdueCount', coalesce(pts.overdue_count, 0),
        'blockedCount', coalesce(pts.blocked_count, 0),
        'commentsCount', coalesce(pcs.comments_count, 0),
        'attachmentsCount', coalesce(pts.attachments_count, 0),
        'collaborators', coalesce(pcj.collaborators, '[]'::jsonb),
        'lastActivityAt', greatest(
          p.updated_at,
          coalesce(pts.max_task_updated_at, p.updated_at),
          coalesce(pcs.max_comment_at, p.updated_at)
        ),
        'createdAt', p.created_at
      ) order by p.created_at desc
    ),
    '[]'::jsonb
  )
  into v_projects
  from public.projects p
  left join auth.users u on u.id = p.owner_id
  left join proj_task_stats pts on pts.project_id = p.id
  left join proj_comment_stats pcs on pcs.project_id = p.id
  left join proj_collab_json pcj on pcj.project_id = p.id;

  return jsonb_build_object(
    'currentUser', jsonb_build_object('id', v_caller_id, 'email', v_caller_email, 'role', v_caller_role),
    'projects', v_projects
  );
end;
$$;

grant execute on function public.admin_get_projects_enriched() to authenticated;

-- 5c. admin_get_storage_details()
create or replace function public.admin_get_storage_details()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_caller_role text := public.get_my_role();
  v_limit_bytes constant bigint := 1073741824; -- 1,024 MB = 1 GB
  v_bytes_per_mb constant double precision := 1048576.0;
  v_used_bytes bigint := 0;
  v_total_files integer := 0;
  v_total_buckets integer := 0;
  v_orphan_count integer := 0;
  v_orphan_bytes bigint := 0;
  v_buckets jsonb;
  v_per_user jsonb;
  v_files jsonb;
begin
  if v_caller_id is null or v_caller_role not in ('super_admin', 'admin', 'viewer') then
    raise exception 'Forbidden: Admin console access required.' using errcode = '42501';
  end if;

  with
  referenced_paths as (
    select distinct
      trim(
        case
          when jsonb_typeof(elem) = 'string' then trim(both '"' from elem::text)
          when jsonb_typeof(elem) = 'object' then coalesce(elem ->> 'path', '')
          else ''
        end
      ) as path,
      min(t.id::text) as task_id,
      min(t.title) as task_title
    from public.tasks t,
      lateral jsonb_array_elements(
        case when jsonb_typeof(t.images) = 'array' then t.images else '[]'::jsonb end
      ) as elem
    where trim(
      case
        when jsonb_typeof(elem) = 'string' then trim(both '"' from elem::text)
        when jsonb_typeof(elem) = 'object' then coalesce(elem ->> 'path', '')
        else ''
      end
    ) <> ''
    group by 1
  ),
  active_avatars as (
    select
      user_id::text || '/avatar.webp' as path,
      user_id::text as owner_uid
    from public.user_profiles
    where nullif(trim(coalesce(avatar_url, '')), '') is not null
  ),
  objects_enriched as (
    select
      o.id,
      o.bucket_id,
      o.name,
      case
        when coalesce(o.metadata ->> 'size', '') ~ '^[0-9]+$' then (o.metadata ->> 'size')::bigint
        else 0::bigint
      end as size_bytes,
      coalesce(o.metadata ->> 'mimetype', 'application/octet-stream') as mime_type,
      o.created_at,
      coalesce(o.updated_at, o.created_at) as updated_at,
      (string_to_array(o.name, '/'))[1] as folder_uid,
      rp.task_id as linked_task_id,
      rp.task_title as linked_task_title,
      case
        when o.bucket_id = 'task-attachments' then rp.path is null
        when o.bucket_id = 'avatars' then aa.path is null
        else false
      end as is_orphan
    from storage.objects o
    left join referenced_paths rp
      on o.bucket_id = 'task-attachments' and rp.path = o.name
    left join active_avatars aa
      on o.bucket_id = 'avatars' and aa.path = o.name
  ),
  bucket_aggs as (
    select
      b.id,
      coalesce(b.name, b.id) as name,
      coalesce(b.public, false) as is_public,
      b.file_size_limit,
      b.allowed_mime_types,
      b.created_at,
      b.updated_at,
      count(oe.id)::int as file_count,
      coalesce(sum(oe.size_bytes), 0::bigint)::bigint as used_bytes,
      count(oe.id) filter (where oe.is_orphan)::int as orphan_count,
      coalesce(sum(oe.size_bytes) filter (where oe.is_orphan), 0::bigint)::bigint as orphan_bytes
    from storage.buckets b
    left join objects_enriched oe on oe.bucket_id = b.id
    group by b.id, b.name, b.public, b.file_size_limit, b.allowed_mime_types, b.created_at, b.updated_at
  )
  select
    count(*)::int,
    coalesce(sum(file_count), 0)::int,
    coalesce(sum(used_bytes), 0::bigint)::bigint,
    coalesce(sum(orphan_count), 0)::int,
    coalesce(sum(orphan_bytes), 0::bigint)::bigint,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'name', name,
          'public', is_public,
          'fileCount', file_count,
          'usedBytes', used_bytes,
          'usedMb', used_bytes::double precision / v_bytes_per_mb,
          'pctOfLimit', least(100, round((used_bytes::numeric / v_limit_bytes::numeric) * 10000) / 100),
          'orphanCount', orphan_count,
          'orphanBytes', orphan_bytes,
          'fileSizeLimitBytes', file_size_limit,
          'allowedMimeTypes', allowed_mime_types,
          'createdAt', created_at,
          'updatedAt', updated_at
        ) order by used_bytes desc, name asc
      ),
      '[]'::jsonb
    )
  into v_total_buckets, v_total_files, v_used_bytes, v_orphan_count, v_orphan_bytes, v_buckets
  from bucket_aggs;

  -- Per-user breakdown
  with
  referenced_paths as (
    select distinct
      trim(
        case
          when jsonb_typeof(elem) = 'string' then trim(both '"' from elem::text)
          when jsonb_typeof(elem) = 'object' then coalesce(elem ->> 'path', '')
          else ''
        end
      ) as path
    from public.tasks t,
      lateral jsonb_array_elements(
        case when jsonb_typeof(t.images) = 'array' then t.images else '[]'::jsonb end
      ) as elem
    where trim(
      case
        when jsonb_typeof(elem) = 'string' then trim(both '"' from elem::text)
        when jsonb_typeof(elem) = 'object' then coalesce(elem ->> 'path', '')
        else ''
      end
    ) <> ''
  ),
  per_user_raw as (
    select
      (string_to_array(o.name, '/'))[1] as folder_uid,
      count(*)::int as file_count,
      coalesce(sum(case when o.bucket_id = 'task-attachments' and coalesce(o.metadata ->> 'size', '') ~ '^[0-9]+$' then (o.metadata ->> 'size')::bigint else 0::bigint end), 0::bigint)::bigint as attachments_bytes,
      coalesce(sum(case when o.bucket_id = 'avatars' and coalesce(o.metadata ->> 'size', '') ~ '^[0-9]+$' then (o.metadata ->> 'size')::bigint else 0::bigint end), 0::bigint)::bigint as avatars_bytes,
      coalesce(sum(case when coalesce(o.metadata ->> 'size', '') ~ '^[0-9]+$' then (o.metadata ->> 'size')::bigint else 0::bigint end), 0::bigint)::bigint as total_bytes
    from storage.objects o
    where o.bucket_id in ('task-attachments', 'avatars')
      and (string_to_array(o.name, '/'))[1] is not null
    group by 1
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'userId', pur.folder_uid,
        'email', coalesce(lower(u.email), 'unknown'),
        'avatarUrl', up.avatar_url,
        'fileCount', pur.file_count,
        'attachmentsBytes', pur.attachments_bytes,
        'avatarsBytes', pur.avatars_bytes,
        'totalBytes', pur.total_bytes
      ) order by pur.total_bytes desc
    ),
    '[]'::jsonb
  )
  into v_per_user
  from per_user_raw pur
  left join auth.users u on u.id::text = pur.folder_uid
  left join public.user_profiles up on up.user_id::text = pur.folder_uid;

  -- Detailed file browser list (top 500 by size)
  with
  referenced_paths as (
    select distinct
      trim(
        case
          when jsonb_typeof(elem) = 'string' then trim(both '"' from elem::text)
          when jsonb_typeof(elem) = 'object' then coalesce(elem ->> 'path', '')
          else ''
        end
      ) as path,
      min(t.id::text) as task_id,
      min(t.title) as task_title
    from public.tasks t,
      lateral jsonb_array_elements(
        case when jsonb_typeof(t.images) = 'array' then t.images else '[]'::jsonb end
      ) as elem
    where trim(
      case
        when jsonb_typeof(elem) = 'string' then trim(both '"' from elem::text)
        when jsonb_typeof(elem) = 'object' then coalesce(elem ->> 'path', '')
        else ''
      end
    ) <> ''
    group by 1
  ),
  active_avatars as (
    select user_id::text || '/avatar.webp' as path
    from public.user_profiles
    where nullif(trim(coalesce(avatar_url, '')), '') is not null
  ),
  files_raw as (
    select
      o.id,
      o.bucket_id,
      o.name,
      case
        when coalesce(o.metadata ->> 'size', '') ~ '^[0-9]+$' then (o.metadata ->> 'size')::bigint
        else 0::bigint
      end as size_bytes,
      coalesce(o.metadata ->> 'mimetype', 'application/octet-stream') as mime_type,
      o.created_at,
      coalesce(o.updated_at, o.created_at) as updated_at,
      (string_to_array(o.name, '/'))[1] as uploader_id,
      lower(coalesce(u.email, '')) as uploader_email,
      rp.task_id as linked_task_id,
      rp.task_title as linked_task_title,
      case
        when o.bucket_id = 'task-attachments' then rp.path is null
        when o.bucket_id = 'avatars' then aa.path is null
        else false
      end as is_orphan
    from storage.objects o
    left join referenced_paths rp
      on o.bucket_id = 'task-attachments' and rp.path = o.name
    left join active_avatars aa
      on o.bucket_id = 'avatars' and aa.path = o.name
    left join auth.users u
      on u.id::text = (string_to_array(o.name, '/'))[1]
    order by size_bytes desc, updated_at desc
    limit 500
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'bucketId', bucket_id,
        'name', name,
        'sizeBytes', size_bytes,
        'mimeType', mime_type,
        'createdAt', created_at,
        'updatedAt', updated_at,
        'uploaderId', uploader_id,
        'uploaderEmail', uploader_email,
        'isOrphan', is_orphan,
        'linkedTaskId', linked_task_id,
        'linkedTaskTitle', linked_task_title
      )
    ),
    '[]'::jsonb
  )
  into v_files
  from files_raw;

  return jsonb_build_object(
    'currentUser', jsonb_build_object('id', v_caller_id, 'email', v_caller_email, 'role', v_caller_role),
    'storageStats', jsonb_build_object(
      'source', 'supabase_live',
      'limitBytes', v_limit_bytes,
      'limitMb', 1024,
      'usedBytes', v_used_bytes,
      'usedMb', v_used_bytes::double precision / v_bytes_per_mb,
      'remainingBytes', greatest(0::bigint, v_limit_bytes - v_used_bytes),
      'remainingMb', greatest(0::bigint, v_limit_bytes - v_used_bytes)::double precision / v_bytes_per_mb,
      'usagePct', least(100, round((v_used_bytes::numeric / v_limit_bytes::numeric) * 1000) / 10),
      'totalBuckets', v_total_buckets,
      'totalFiles', v_total_files,
      'orphanCount', v_orphan_count,
      'orphanBytes', v_orphan_bytes,
      'truncated', v_total_files > 500
    ),
    'buckets', v_buckets,
    'perUser', v_per_user,
    'files', v_files
  );
end;
$$;

grant execute on function public.admin_get_storage_details() to authenticated;

-- 5d. admin_set_user_role() (enables immediate localhost viewer role assignment)
create or replace function public.admin_set_user_role(
  p_target_user_id uuid,
  p_next_role text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_caller_role text := public.get_my_role();
  v_prev_role text := 'user';
  v_target_email text := '';
  v_clean_next text := trim(coalesce(p_next_role, ''));
begin
  if v_caller_id is null or v_caller_role not in ('super_admin', 'admin') then
    raise exception 'Forbidden: Only Admin or Super Admin can change roles.' using errcode = '42501';
  end if;

  if v_clean_next not in ('super_admin', 'admin', 'viewer', 'user') then
    raise exception 'Invalid role: %', v_clean_next using errcode = '22023';
  end if;

  if p_target_user_id is null or p_target_user_id = v_caller_id then
    raise exception 'You cannot change your own role.' using errcode = '22023';
  end if;

  select lower(coalesce(email, '')) into v_target_email
  from auth.users
  where id = p_target_user_id;

  if v_target_email is null then
    raise exception 'User not found.' using errcode = 'P0002';
  end if;

  select coalesce(role, 'user') into v_prev_role
  from public.user_roles
  where user_id = p_target_user_id;
  v_prev_role := coalesce(v_prev_role, 'user');

  if v_caller_role = 'admin' and (v_prev_role not in ('user', 'viewer') or v_clean_next not in ('user', 'viewer')) then
    raise exception 'Admins can only manage User and Viewer roles.' using errcode = '42501';
  end if;

  insert into public.user_roles (user_id, email, role, assigned_by, updated_at)
  values (p_target_user_id, v_target_email, v_clean_next, v_caller_id, now())
  on conflict (user_id) do update
    set email = excluded.email,
        role = excluded.role,
        assigned_by = excluded.assigned_by,
        updated_at = now();

  insert into public.activity_logs (
    actor_id,
    actor_email,
    actor_role,
    action,
    entity_type,
    entity_id,
    target_email,
    category,
    details
  ) values (
    v_caller_id,
    v_caller_email,
    v_caller_role,
    'admin_role_updated',
    'user',
    p_target_user_id::text,
    v_target_email,
    'admin',
    jsonb_build_object(
      'target_email', v_target_email,
      'from_role', v_prev_role,
      'to_role', v_clean_next,
      'changes', jsonb_build_object('role', jsonb_build_object('from', v_prev_role, 'to', v_clean_next))
    )
  );

  return jsonb_build_object('ok', true, 'userId', p_target_user_id, 'role', v_clean_next);
end;
$$;

grant execute on function public.admin_set_user_role(uuid, text) to authenticated;

-- 5e. admin_prune_activity_logs()
create or replace function public.admin_prune_activity_logs(p_older_than_days integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_caller_role text := public.get_my_role();
  v_deleted integer := 0;
begin
  if v_caller_id is null or v_caller_role not in ('super_admin', 'admin') then
    raise exception 'Forbidden: Only Admin or Super Admin can prune activity logs.' using errcode = '42501';
  end if;

  if p_older_than_days is null or p_older_than_days < 7 or p_older_than_days > 3650 then
    raise exception 'Retention window must be between 7 and 3650 days.' using errcode = '22023';
  end if;

  delete from public.activity_logs
  where created_at < now() - make_interval(days => p_older_than_days);

  get diagnostics v_deleted = row_count;

  insert into public.activity_logs (
    actor_id,
    actor_email,
    actor_role,
    action,
    entity_type,
    entity_id,
    category,
    details
  ) values (
    v_caller_id,
    v_caller_email,
    v_caller_role,
    'admin_activities_pruned',
    'activity_logs',
    null,
    'admin',
    jsonb_build_object(
      'deleted_count', v_deleted,
      'older_than_days', p_older_than_days
    )
  );

  return jsonb_build_object('ok', true, 'deletedCount', v_deleted);
end;
$$;

grant execute on function public.admin_prune_activity_logs(integer) to authenticated;
