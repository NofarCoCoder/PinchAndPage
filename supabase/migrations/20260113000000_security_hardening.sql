-- Security hardening (applied live 2026-12-07).

-- 1. Signed-out visitors (anon) get no table access at all; signed-in users only what the app uses.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke insert, update, delete on public.import_requests from authenticated;   -- written only by Edge Functions
revoke all on public.import_worker_lease from authenticated;                    -- worker only
revoke delete on public.profiles from authenticated;                            -- removed with the account

-- 2. Size limits, so nobody can stuff huge values into the database.
alter table public.books
  add constraint books_title_length check (char_length(title) between 1 and 120),
  add constraint books_description_length check (description is null or char_length(description) <= 2000),
  add constraint books_cover_url_length check (cover_image_url is null or char_length(cover_image_url) <= 1024);
alter table public.recipes
  add constraint recipes_title_length check (char_length(title) <= 200),
  add constraint recipes_instructions_length check (instructions is null or char_length(instructions) <= 50000),
  add constraint recipes_source_url_length check (source_url is null or char_length(source_url) <= 2048),
  add constraint recipes_source_url_scheme check (source_url is null or source_url ~* '^https?://'),
  add constraint recipes_prep_time_length check (prep_time is null or char_length(prep_time) <= 40),
  add constraint recipes_difficulty_length check (difficulty is null or char_length(difficulty) <= 20),
  add constraint recipes_source_type_length check (source_type is null or char_length(source_type) <= 30),
  add constraint recipes_ingredients_size check (
    ingredients is null or (jsonb_typeof(ingredients) = 'array' and jsonb_array_length(ingredients) <= 200 and pg_column_size(ingredients) <= 65536)),
  add constraint recipes_media_count check (media_urls is null or cardinality(media_urls) <= 30);
alter table public.profiles
  add constraint profiles_username_length check (username is null or char_length(username) <= 80),
  add constraint profiles_picture_length check (profile_picture is null or char_length(profile_picture) <= 1024);

-- 3. Quotas: at most 300 cookbooks per person and 1,000 recipes per cookbook.
create or replace function private.enforce_book_quota() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select count(*) from public.books where owner_id = new.owner_id) >= 300 then
    raise exception 'cookbook_limit' using errcode = 'P0001', hint = 'At most 300 cookbooks per account.';
  end if;
  return new;
end $$;
create or replace function private.enforce_recipe_quota() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select count(*) from public.recipes where book_id = new.book_id) >= 1000 then
    raise exception 'recipe_limit' using errcode = 'P0001', hint = 'At most 1,000 recipes per cookbook.';
  end if;
  return new;
end $$;
revoke all on function private.enforce_book_quota() from public, anon, authenticated;
revoke all on function private.enforce_recipe_quota() from public, anon, authenticated;
drop trigger if exists books_quota on public.books;
create trigger books_quota before insert on public.books for each row execute function private.enforce_book_quota();
drop trigger if exists recipes_quota on public.recipes;
create trigger recipes_quota before insert on public.recipes for each row execute function private.enforce_recipe_quota();

-- 4. Storage: at most 2,000 photos/videos per person (covers and recipe media together).
drop policy if exists "Users can upload own media" on storage.objects;
create policy "Users can upload own media" on storage.objects for insert to authenticated
with check (
  bucket_id = any (array['covers', 'recipe-media'])
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select count(*) from storage.objects o
       where o.bucket_id = any (array['covers', 'recipe-media'])
         and (storage.foldername(o.name))[1] = (select auth.uid())::text) < 2000
);
