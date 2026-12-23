-- 012_storage_delete_owner_policy.sql
-- Allow the uploader (owner) of a task attachment to delete their own file even
-- after the parent task or project row has been deleted (e.g. deferred Undo cleanup
-- or cascade project delete).

drop policy if exists "Task owner deletes task attachments" on storage.objects;
create policy "Task owner deletes task attachments"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'task-attachments'
    and (
      owner = (select auth.uid())
      or exists (
        select 1
        from public.tasks t
        where t.id::text = (storage.foldername(name))[1]
          and t.user_id = (select auth.uid())
      )
    )
  );
