-- 019_project_info_hub_v2.sql
-- Expand Project Info Hub taxonomy (project statuses + item types)
-- and add atomic owner-checked reorder RPC for drag/keyboard sorting.

-- 1. Expand project_status allowed values on public.projects
alter table public.projects
  drop constraint if exists projects_status_valid;

alter table public.projects
  add constraint projects_status_valid
    check (project_status in ('active', 'building', 'maintenance', 'learning', 'on_hold', 'completed'));

-- 2. Replace item_type CHECK constraint on public.project_info_items
do $$
declare
  v_conname text;
begin
  for v_conname in
    select c.conname
    from pg_catalog.pg_constraint c
    where c.conrelid = 'public.project_info_items'::regclass
      and c.contype = 'c'
      and pg_catalog.pg_get_constraintdef(c.oid) ilike '%item_type%'
  loop
    execute format('alter table public.project_info_items drop constraint if exists %I', v_conname);
  end loop;
end
$$;

alter table public.project_info_items
  add constraint project_info_items_item_type_valid
    check (item_type in ('link', 'credential', 'kv', 'command', 'contact', 'debug', 'note'));

-- 3. Atomic owner-verified reorder RPC for Project Info items
create or replace function public.reorder_project_info_items(
  p_project_id uuid,
  p_ordered_ids uuid[]
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_ordered_ids is null or cardinality(p_ordered_ids) = 0 then
    return;
  end if;

  if not exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and p.owner_id = (select auth.uid())
  ) then
    raise exception 'Only the project owner can reorder project info items.'
      using errcode = '42501';
  end if;

  update public.project_info_items t
  set
    sort_order = (u.ord - 1)::integer,
    updated_at = now()
  from unnest(p_ordered_ids) with ordinality as u(id, ord)
  where t.id = u.id
    and t.project_id = p_project_id
    and t.owner_id = (select auth.uid());
end;
$$;

grant execute on function public.reorder_project_info_items(uuid, uuid[]) to authenticated;
