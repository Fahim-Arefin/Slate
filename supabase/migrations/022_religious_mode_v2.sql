-- 022_religious_mode_v2.sql
-- Religious Mode v2:
-- - Separate Waqt-start & 10-min Local Masjid notification flags + translation languages (max 2)
-- - Required excuse_note on prayer_logs when status = 'excused'
-- - Multi-language translations + scholarly details JSONB on daily_guidance_logs

alter table public.user_prayer_settings
  add column if not exists masjid_notif_enabled boolean not null default true,
  add column if not exists waqt_start_notif_enabled boolean not null default true,
  add column if not exists translation_languages text[] not null default array['en', 'bn']::text[];

alter table public.prayer_logs
  add column if not exists excuse_note text not null default '';

alter table public.prayer_logs
  drop constraint if exists prayer_logs_excuse_note_len;

alter table public.prayer_logs
  add constraint prayer_logs_excuse_note_len
    check (char_length(excuse_note) <= 500);

alter table public.daily_guidance_logs
  add column if not exists ayah_translations jsonb not null default '{}'::jsonb,
  add column if not exists hadith_translations jsonb not null default '{}'::jsonb,
  add column if not exists ayah_details jsonb not null default '{}'::jsonb,
  add column if not exists hadith_details jsonb not null default '{}'::jsonb;
