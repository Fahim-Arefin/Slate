-- 020_modes_foundation.sql
-- Phase 0: Pluggable Mode System Foundation
-- Private per-user mode preferences with strict RLS. Zero changes to existing Core Tasks tables.

create table if not exists public.user_mode_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active_mode text not null default 'core'
    check (active_mode in ('core', 'religious', 'decision', 'jobs', 'developer', 'business', 'calc')),
  enabled_modes text[] not null default array['core']::text[],
  updated_at timestamptz not null default now()
);

create or replace function public.enforce_user_mode_preferences_integrity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_allowed text[] := array['core', 'religious', 'decision', 'jobs', 'developer', 'business', 'calc'];
  v_cleaned text[] := array[]::text[];
  v_item text;
begin
  if new.enabled_modes is null then
    v_cleaned := array['core']::text[];
  else
    foreach v_item in array new.enabled_modes loop
      if v_item = any(v_allowed) and not (v_item = any(v_cleaned)) then
        v_cleaned := array_append(v_cleaned, v_item);
      end if;
    end loop;
    if not ('core' = any(v_cleaned)) then
      v_cleaned := array_prepend('core', v_cleaned);
    end if;
  end if;

  new.enabled_modes := v_cleaned;

  if new.active_mode is null or not (new.active_mode = any(new.enabled_modes)) then
    new.active_mode := 'core';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_user_mode_preferences_integrity on public.user_mode_preferences;
create trigger trg_user_mode_preferences_integrity
  before insert or update on public.user_mode_preferences
  for each row
  execute function public.enforce_user_mode_preferences_integrity();

alter table public.user_mode_preferences enable row level security;

drop policy if exists "Users read own mode preferences" on public.user_mode_preferences;
create policy "Users read own mode preferences"
  on public.user_mode_preferences
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own mode preferences" on public.user_mode_preferences;
create policy "Users insert own mode preferences"
  on public.user_mode_preferences
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own mode preferences" on public.user_mode_preferences;
create policy "Users update own mode preferences"
  on public.user_mode_preferences
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own mode preferences" on public.user_mode_preferences;
create policy "Users delete own mode preferences"
  on public.user_mode_preferences
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
