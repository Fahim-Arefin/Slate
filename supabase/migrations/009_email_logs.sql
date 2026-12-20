-- Slate v11: Email delivery & daily Brevo quota monitoring logs for /admin

create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'brevo',
  kind text not null,
  recipient_email text not null,
  subject text not null default '',
  status text not null check (status in ('sent', 'failed')),
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists email_logs_created_at_idx
  on public.email_logs (created_at desc);

alter table public.email_logs enable row level security;

drop policy if exists "Admins read email logs" on public.email_logs;
create policy "Admins read email logs"
  on public.email_logs
  for select
  to authenticated
  using (public.get_my_role() in ('super_admin', 'admin'));
