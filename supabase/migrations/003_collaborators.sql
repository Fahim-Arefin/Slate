-- Slate v5: Collaborators directory + shared assigned tasks RLS

create table if not exists public.collaborators (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  email text not null check (char_length(trim(email)) > 3),
  created_at timestamptz not null default now()
);

create unique index if not exists collaborators_owner_email_uidx
  on public.collaborators (owner_id, lower(email));

alter table public.collaborators enable row level security;

drop policy if exists "Owners manage their own collaborators" on public.collaborators;
create policy "Owners manage their own collaborators"
  on public.collaborators
  for all
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

alter table public.tasks
  add column if not exists assignee_name text,
  add column if not exists assignee_email text;

create index if not exists tasks_assignee_email_idx
  on public.tasks (lower(assignee_email))
  where assignee_email is not null;

-- Update task RLS so collaborators who sign in with their email can view and move assigned tasks,
-- while only the task owner can insert or delete tasks.
drop policy if exists "Users can view their own tasks" on public.tasks;
create policy "Users can view their own tasks"
  on public.tasks
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or lower(coalesce(assignee_email, '')) = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  );

drop policy if exists "Users can update their own tasks" on public.tasks;
create policy "Users can update their own tasks"
  on public.tasks
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    or lower(coalesce(assignee_email, '')) = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  )
  with check (
    (select auth.uid()) = user_id
    or lower(coalesce(assignee_email, '')) = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  );
