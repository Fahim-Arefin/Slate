-- 026_religious_mode_hardening.sql
-- Hardening constraints & schema cleanup for Religious Mode (apply on next deploy).
-- Safe & idempotent: sanitizes any legacy rows before adding CHECK constraints.

-- 1. Deprecate unused masjid_email_enabled default (email reminders currently off by design)
alter table public.user_prayer_settings
  alter column masjid_email_enabled set default false;

comment on column public.user_prayer_settings.masjid_email_enabled is
  'Deprecated: local masjid reminders are delivered in-app / via browser notifications.';

-- 2. Enforce translation_languages length between 1 and 2
update public.user_prayer_settings
set translation_languages = array['en']::text[]
where translation_languages is null
   or coalesce(array_length(translation_languages, 1), 0) = 0;

update public.user_prayer_settings
set translation_languages = translation_languages[1:2]
where coalesce(array_length(translation_languages, 1), 0) > 2;

alter table public.user_prayer_settings
  drop constraint if exists user_prayer_settings_translation_langs_valid;

alter table public.user_prayer_settings
  add constraint user_prayer_settings_translation_langs_valid
    check (
      array_length(translation_languages, 1) between 1 and 2
    );

-- 3. Enforce excuse_note required when status = 'excused'
update public.prayer_logs
set excuse_note = 'Excused prayer'
where status = 'excused'
  and char_length(btrim(coalesce(excuse_note, ''))) < 3;

alter table public.prayer_logs
  drop constraint if exists prayer_logs_excuse_note_required;

alter table public.prayer_logs
  add constraint prayer_logs_excuse_note_required
    check (
      status <> 'excused' or char_length(btrim(excuse_note)) >= 3
    );

-- 4. Enforce in_jamaat = false when status <> 'on_time'
update public.prayer_logs
set in_jamaat = false
where status <> 'on_time'
  and in_jamaat = true;

alter table public.prayer_logs
  drop constraint if exists prayer_logs_in_jamaat_valid;

alter table public.prayer_logs
  add constraint prayer_logs_in_jamaat_valid
    check (
      status = 'on_time' or in_jamaat = false
    );
