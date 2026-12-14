-- Bookmarks: the owner's ribbon in a cookbook ({ recipeId, color }).
alter table public.books add column if not exists bookmark jsonb;
alter table public.books add constraint books_bookmark_shape check (
  bookmark is null or (jsonb_typeof(bookmark) = 'object' and pg_column_size(bookmark) <= 256)
);

-- Share links: a secret token that lets signed-in people see one cookbook or
-- recipe and copy it into their own account (through the "share" Edge Function).
create table if not exists public.share_links (
  token text primary key default encode(extensions.gen_random_bytes(20), 'hex'),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('book', 'recipe')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  unique (owner_id, kind, target_id)
);
alter table public.share_links enable row level security;

-- Owners see, make and remove only their own links, and only for their own cookbooks and recipes.
create policy "Owners see their share links" on public.share_links for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owners share their own things" on public.share_links for insert to authenticated
  with check (
    (select auth.uid()) = owner_id and (
      (kind = 'book' and exists (select 1 from public.books b where b.id = target_id and b.owner_id = (select auth.uid())))
      or (kind = 'recipe' and exists (
        select 1 from public.recipes r join public.books b on b.id = r.book_id
        where r.id = target_id and b.owner_id = (select auth.uid())))
    )
  );
create policy "Owners remove their share links" on public.share_links for delete to authenticated
  using ((select auth.uid()) = owner_id);
revoke all on public.share_links from anon;
grant select, insert, delete on public.share_links to authenticated;

-- Copies made from links share the per-person hourly counter with imports.
alter table public.import_requests drop constraint if exists import_requests_kind_check;
alter table public.import_requests add constraint import_requests_kind_check check (kind in ('link', 'photo', 'share'));
