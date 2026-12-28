-- 015_task_previous_location.sql
-- Remember a task's previous column and board position when marked Done so reopening restores it accurately.

alter table public.tasks
  add column if not exists previous_status text,
  add column if not exists previous_position double precision;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tasks_previous_status_valid'
      and conrelid = 'public.tasks'::regclass
  ) then
    alter table public.tasks
      add constraint tasks_previous_status_valid
        check (previous_status is null or previous_status in ('todo', 'in_progress'));
  end if;
end $$;
