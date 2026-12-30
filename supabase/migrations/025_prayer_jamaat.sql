-- 025_prayer_jamaat.sql
-- Religious Mode v5: Optional Jama'at (congregation/mosque) tracking on prayer_logs
-- Uses 1-byte boolean NOT NULL DEFAULT false; existing RLS policies on public.prayer_logs cover it.

alter table public.prayer_logs
  add column if not exists in_jamaat boolean not null default false;
