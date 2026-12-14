-- Favorite cookbooks and the owner's own shelf order.
alter table public.books
  add column if not exists is_favorite boolean not null default false,
  add column if not exists position integer;

comment on column public.books.is_favorite is 'The owner marked this cookbook as a favorite.';
comment on column public.books.position is 'The owner''s own shelf order (lower first). Null = not arranged yet.';

create index if not exists books_owner_position_idx on public.books (owner_id, position);
