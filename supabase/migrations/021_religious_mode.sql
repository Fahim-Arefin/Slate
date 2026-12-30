-- 021_religious_mode.sql
-- Phase 1: Religious Mode (Namaz Tracker + Daily Ayah & Sahih Hadith + Unified Guidance Vault)
-- 100% free, private per-user tables with strict RLS. Zero changes to existing Core Tasks tables.

create or replace function public.set_religious_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 1. User prayer settings
create table if not exists public.user_prayer_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  city_label text not null default 'Dhaka, Bangladesh'
    check (char_length(city_label) <= 120),
  latitude double precision not null default 23.8103
    check (latitude >= -90 and latitude <= 90),
  longitude double precision not null default 90.4125
    check (longitude >= -180 and longitude <= 180),
  calculation_method text not null default 'Karachi'
    check (
      calculation_method in (
        'Karachi',
        'MuslimWorldLeague',
        'NorthAmerica',
        'Egyptian',
        'UmmAlQura',
        'Dubai',
        'Qatar',
        'Kuwait',
        'MoonsightingCommittee',
        'Singapore',
        'Tehran',
        'Turkey'
      )
    ),
  madhab text not null default 'hanafi'
    check (madhab in ('hanafi', 'shafi')),
  offsets jsonb not null default '{"fajr":0,"dhuhr":0,"asr":0,"maghrib":0,"isha":0}'::jsonb,
  show_focus_strip boolean not null default true,
  daily_guidance_notif boolean not null default true,
  browser_notif_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_prayer_settings_updated_at on public.user_prayer_settings;
create trigger trg_user_prayer_settings_updated_at
  before update on public.user_prayer_settings
  for each row
  execute function public.set_religious_updated_at();

alter table public.user_prayer_settings enable row level security;

drop policy if exists "Users read own prayer settings" on public.user_prayer_settings;
create policy "Users read own prayer settings"
  on public.user_prayer_settings
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own prayer settings" on public.user_prayer_settings;
create policy "Users insert own prayer settings"
  on public.user_prayer_settings
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own prayer settings" on public.user_prayer_settings;
create policy "Users update own prayer settings"
  on public.user_prayer_settings
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own prayer settings" on public.user_prayer_settings;
create policy "Users delete own prayer settings"
  on public.user_prayer_settings
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 2. Prayer logs
create table if not exists public.prayer_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  prayer_name text not null
    check (prayer_name in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha')),
  status text not null
    check (status in ('on_time', 'qada', 'excused', 'missed')),
  logged_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date, prayer_name)
);

create index if not exists prayer_logs_user_date_idx
  on public.prayer_logs (user_id, log_date desc);

drop trigger if exists trg_prayer_logs_updated_at on public.prayer_logs;
create trigger trg_prayer_logs_updated_at
  before update on public.prayer_logs
  for each row
  execute function public.set_religious_updated_at();

alter table public.prayer_logs enable row level security;

drop policy if exists "Users read own prayer logs" on public.prayer_logs;
create policy "Users read own prayer logs"
  on public.prayer_logs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own prayer logs" on public.prayer_logs;
create policy "Users insert own prayer logs"
  on public.prayer_logs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own prayer logs" on public.prayer_logs;
create policy "Users update own prayer logs"
  on public.prayer_logs
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own prayer logs" on public.prayer_logs;
create policy "Users delete own prayer logs"
  on public.prayer_logs
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Daily guidance logs (Unified Guidance Vault)
create table if not exists public.daily_guidance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  ayah_arabic text not null default '',
  ayah_english text not null default '',
  ayah_surah text not null default '',
  ayah_ref text not null default '',
  ayah_source text not null default 'Sahih International',
  hadith_arabic text not null default '',
  hadith_english text not null default '',
  hadith_collection text not null default '',
  hadith_ref text not null default '',
  hadith_grade text not null default 'Sahih',
  ayah_bookmarked boolean not null default false,
  hadith_bookmarked boolean not null default false,
  ayah_reflection text not null default ''
    check (char_length(ayah_reflection) <= 2000),
  hadith_reflection text not null default ''
    check (char_length(hadith_reflection) <= 2000),
  notified_at timestamptz not null default now(),
  read_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create index if not exists daily_guidance_logs_user_date_idx
  on public.daily_guidance_logs (user_id, log_date desc);

create index if not exists daily_guidance_logs_user_unread_idx
  on public.daily_guidance_logs (user_id, log_date desc)
  where read_at is null;

drop trigger if exists trg_daily_guidance_logs_updated_at on public.daily_guidance_logs;
create trigger trg_daily_guidance_logs_updated_at
  before update on public.daily_guidance_logs
  for each row
  execute function public.set_religious_updated_at();

alter table public.daily_guidance_logs enable row level security;

drop policy if exists "Users read own guidance logs" on public.daily_guidance_logs;
create policy "Users read own guidance logs"
  on public.daily_guidance_logs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own guidance logs" on public.daily_guidance_logs;
create policy "Users insert own guidance logs"
  on public.daily_guidance_logs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own guidance logs" on public.daily_guidance_logs;
create policy "Users update own guidance logs"
  on public.daily_guidance_logs
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own guidance logs" on public.daily_guidance_logs;
create policy "Users delete own guidance logs"
  on public.daily_guidance_logs
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
