-- How a cookbook's cover is designed: cloth color, title font, how the photo
-- sits on the cover, and a short line of text. Kept as one small JSON object
-- so new design options don't need a migration each.
alter table public.books
  add column if not exists cover_style jsonb;

alter table public.books
  drop constraint if exists books_cover_style_check;

alter table public.books
  add constraint books_cover_style_check check (
    cover_style is null
    or (jsonb_typeof(cover_style) = 'object' and pg_column_size(cover_style) <= 2048)
  );

comment on column public.books.cover_style is
  'Cover design: { color, font, photo (full|framed|top), text, titleOnPhoto }. Null = default cloth cover.';
