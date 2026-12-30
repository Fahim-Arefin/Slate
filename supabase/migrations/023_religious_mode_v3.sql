-- 023_religious_mode_v3.sql
-- Religious Mode v3:
-- - User-adjustable lead minutes for Local Masjid prayer notifications (1..60 min)
-- - Toggle for Local Masjid email reminder (via Brevo Edge Function when deployed)

alter table public.user_prayer_settings
  add column if not exists masjid_alert_lead_minutes integer not null default 10,
  add column if not exists masjid_email_enabled boolean not null default true;

alter table public.user_prayer_settings
  drop constraint if exists user_prayer_settings_lead_minutes_valid;

alter table public.user_prayer_settings
  add constraint user_prayer_settings_lead_minutes_valid
    check (masjid_alert_lead_minutes >= 1 and masjid_alert_lead_minutes <= 60);
