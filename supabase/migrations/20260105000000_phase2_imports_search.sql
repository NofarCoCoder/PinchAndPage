-- Phase 2: recipe import (link / photo) and search.
--   * import_requests: one row per import attempt, used by the Edge Functions for
--     per-user rate limiting. Written only by the functions (service role).
--   * import-temp bucket: private, short-lived uploads of recipe photos for
--     import-photo; each user may only touch their own folder.
--   * search_recipes(q): title + ingredient search that runs with the caller's
--     rights (security invoker), so the existing RLS policies decide what is visible.

-- 1. Import rate limiting -----------------------------------------------------------
create table if not exists public.import_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('link', 'photo')),
  created_at timestamptz not null default now()
);

alter table public.import_requests enable row level security;

drop policy if exists "Users can view own import requests" on public.import_requests;
create policy "Users can view own import requests" on public.import_requests
  for select to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_import_requests_user_time
  on public.import_requests (user_id, created_at desc);

-- 2. Temporary uploads for photo import ----------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'import-temp',
  'import-temp',
  false,
  10485760, -- 10 MB per page
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload own import photos" on storage.objects;
create policy "Users can upload own import photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'import-temp'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can read own import photos" on storage.objects;
create policy "Users can read own import photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'import-temp'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete own import photos" on storage.objects;
create policy "Users can delete own import photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'import-temp'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 3. Recipe search -----------------------------------------------------------------
create or replace function public.search_recipes(q text)
returns setof public.recipes
language sql
stable
security invoker
set search_path = ''
as $$
  with term as (
    -- Escape LIKE wildcards so "50%" or "a_b" match literally.
    select '%' || replace(replace(replace(btrim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  )
  select r.*
  from public.recipes r, term
  where length(btrim(q)) > 0
    and (r.title ilike term.pattern or r.ingredients::text ilike term.pattern)
  order by r.updated_at desc
  limit 50;
$$;

revoke execute on function public.search_recipes(text) from public, anon;
grant execute on function public.search_recipes(text) to authenticated;
