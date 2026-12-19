-- Slate v4: Daily email notifications tracking + user preferences + future assignee support

alter table public.tasks
  add column if not exists assignee_id uuid references auth.users(id) on delete set null,
  add column if not exists start_notified_at timestamptz,
  add column if not exists overdue_notified_at timestamptz,
  add column if not exists overdue_notified_status text
    check (overdue_notified_status in ('todo', 'in_progress'));

create index if not exists tasks_reminder_scan_idx
  on public.tasks (status, start_date, end_date)
  where status <> 'done';

create table if not exists public.user_notification_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_enabled boolean not null default true,
  timezone text not null default 'Asia/Dhaka',
  updated_at timestamptz not null default now()
);

alter table public.user_notification_prefs enable row level security;

drop policy if exists "Users manage their own notification prefs" on public.user_notification_prefs;
create policy "Users manage their own notification prefs"
  on public.user_notification_prefs
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
