-- 027_prayer_witr.sql
-- Religious Mode v6: Optional Witr rakat tracking for Isha prayer_logs
-- Nullable smallint column so unlogged Witr remains NULL (distinct from 0).
-- Existing RLS policies on public.prayer_logs already cover this column.

alter table public.prayer_logs
  add column if not exists rakat_witr smallint null;

alter table public.prayer_logs
  drop constraint if exists prayer_logs_rakat_witr_valid;

alter table public.prayer_logs
  add constraint prayer_logs_rakat_witr_valid
    check (rakat_witr is null or (rakat_witr >= 0 and rakat_witr <= 11));
