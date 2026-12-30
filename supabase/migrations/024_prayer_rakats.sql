-- 024_prayer_rakats.sql
-- Religious Mode v4: Optional per-prayer rakat tracking (Fard, Sunnah, Nafl)
-- Nullable smallint columns so unlogged rakats remain NULL (distinct from 0).
-- Existing RLS policies on public.prayer_logs already cover these columns.

alter table public.prayer_logs
  add column if not exists rakat_fard smallint null,
  add column if not exists rakat_sunnah smallint null,
  add column if not exists rakat_nafl smallint null;

alter table public.prayer_logs
  drop constraint if exists prayer_logs_rakat_fard_valid,
  drop constraint if exists prayer_logs_rakat_sunnah_valid,
  drop constraint if exists prayer_logs_rakat_nafl_valid;

alter table public.prayer_logs
  add constraint prayer_logs_rakat_fard_valid
    check (rakat_fard is null or (rakat_fard >= 0 and rakat_fard <= 20)),
  add constraint prayer_logs_rakat_sunnah_valid
    check (rakat_sunnah is null or (rakat_sunnah >= 0 and rakat_sunnah <= 30)),
  add constraint prayer_logs_rakat_nafl_valid
    check (rakat_nafl is null or (rakat_nafl >= 0 and rakat_nafl <= 50));
