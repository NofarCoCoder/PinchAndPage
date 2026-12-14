-- The upload policy counted storage.objects from inside its own policy, which
-- Postgres refuses ("infinite recursion"), so every photo upload failed.
-- The count now runs in a function that reads the table directly.
create or replace function private.media_file_count(uid uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects o
  where o.bucket_id in ('covers', 'recipe-media')
    and (storage.foldername(o.name))[1] = uid::text;
$$;
revoke all on function private.media_file_count(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.media_file_count(uuid) to authenticated;

drop policy if exists "Users can upload own media" on storage.objects;
create policy "Users can upload own media" on storage.objects for insert to authenticated
with check (
  bucket_id = any (array['covers', 'recipe-media'])
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and private.media_file_count((select auth.uid())) < 2000
);
