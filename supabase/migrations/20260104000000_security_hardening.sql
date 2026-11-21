-- Security hardening (Phase 0 follow-up), following the Supabase security checklist:
--   * the sign-up trigger function moves out of the exposed `public` schema and
--     can no longer be called through /rest/v1/rpc
--   * every policy targets `authenticated` explicitly, caches auth.uid() with a
--     sub-select, and UPDATE policies carry an explicit WITH CHECK
--   * media buckets become private: files are served with signed URLs
--     (see src/lib/supabase.ts → resolveMediaUrl)

-- 1. Sign-up trigger function --------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, profile_picture, updated_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'profile_picture',
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

drop function if exists public.handle_new_user();

-- 2. Profiles -------------------------------------------------------------------
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;

create policy "Users can view own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert own profile" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3. Books ----------------------------------------------------------------------
drop policy if exists "Users can view own books" on public.books;
drop policy if exists "Users can create own books" on public.books;
drop policy if exists "Users can update own books" on public.books;
drop policy if exists "Users can delete own books" on public.books;

create policy "Users can view own books" on public.books
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Users can create own books" on public.books
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "Users can update own books" on public.books
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Users can delete own books" on public.books
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- 4. Recipes (ownership checked through the parent book) ------------------------
drop policy if exists "Users can view recipes in their books" on public.recipes;
drop policy if exists "Users can insert into their books" on public.recipes;
drop policy if exists "Users can update recipes in their books" on public.recipes;
drop policy if exists "Users can delete recipes in their books" on public.recipes;

create policy "Users can view recipes in their books" on public.recipes
  for select to authenticated
  using (exists (
    select 1 from public.books b
    where b.id = recipes.book_id and b.owner_id = (select auth.uid())
  ));

create policy "Users can insert into their books" on public.recipes
  for insert to authenticated
  with check (exists (
    select 1 from public.books b
    where b.id = recipes.book_id and b.owner_id = (select auth.uid())
  ));

create policy "Users can update recipes in their books" on public.recipes
  for update to authenticated
  using (exists (
    select 1 from public.books b
    where b.id = recipes.book_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.books b
    where b.id = recipes.book_id and b.owner_id = (select auth.uid())
  ));

create policy "Users can delete recipes in their books" on public.recipes
  for delete to authenticated
  using (exists (
    select 1 from public.books b
    where b.id = recipes.book_id and b.owner_id = (select auth.uid())
  ));

-- The UNIQUE constraint on username already creates an index.
drop index if exists public.idx_profiles_username;

-- Favorites tab filters on is_favorite for the signed-in user's recipes.
create index if not exists idx_recipes_favorite on public.recipes (book_id) where is_favorite;

-- 5. Private media buckets --------------------------------------------------------
update storage.buckets set public = false where id in ('covers', 'recipe-media');
