-- Storage buckets for book covers and recipe media.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'covers',
    'covers',
    true,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
  ),
  (
    'recipe-media',
    'recipe-media',
    true,
    52428800, -- 50 MB
    array[
      'image/jpeg', 'image/png', 'image/webp', 'image/heic',
      'video/mp4', 'video/quicktime', 'video/webm'
    ]
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Objects live under <user-id>/<subpath>/<file>; a user may only touch their own folder.
drop policy if exists "Users can view own media" on storage.objects;
create policy "Users can view own media" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('covers', 'recipe-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can upload own media" on storage.objects;
create policy "Users can upload own media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('covers', 'recipe-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update own media" on storage.objects;
create policy "Users can update own media" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('covers', 'recipe-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('covers', 'recipe-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete own media" on storage.objects;
create policy "Users can delete own media" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('covers', 'recipe-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
