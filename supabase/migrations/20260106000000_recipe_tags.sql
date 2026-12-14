-- Phase 2.5: recipe tags (diet, equipment, time, plus the person's own tags).
--   * recipes.tags: text[]; built-in tags are stable keys such as 'gluten-free',
--     'no-oven' or 'ready-10' (the app translates them); anything else is a tag the
--     person typed themselves and is shown as written.
--   * GIN index so "has all of these tags" (tags @> array[...]) stays fast.
--   * search_recipes(q, tag_filter): text search and/or tag filter, still security
--     invoker so the existing RLS policies decide which recipes are visible.

-- 1. Validation helper (immutable, so it can back a CHECK constraint) -----------------
create schema if not exists private;

create or replace function private.valid_recipe_tags(tags text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(cardinality(tags), 0) <= 20
    and not exists (
      select 1 from unnest(tags) as t(tag)
      where tag is null or length(btrim(tag)) = 0 or length(tag) > 30
    );
$$;

-- 2. Column + constraint + index --------------------------------------------------------
alter table public.recipes
  add column if not exists tags text[] not null default '{}';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'recipes_tags_valid'
      and conrelid = 'public.recipes'::regclass
  ) then
    alter table public.recipes
      add constraint recipes_tags_valid check (private.valid_recipe_tags(tags));
  end if;
end $$;

create index if not exists idx_recipes_tags on public.recipes using gin (tags);

-- 3. Search with optional tag filter ------------------------------------------------------
drop function if exists public.search_recipes(text);

create or replace function public.search_recipes(q text default '', tag_filter text[] default '{}')
returns setof public.recipes
language sql
stable
security invoker
set search_path = ''
as $$
  with term as (
    -- Escape LIKE wildcards so "50%" or "a_b" match literally.
    select '%' || replace(replace(replace(btrim(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  )
  select r.*
  from public.recipes r, term
  where (length(btrim(coalesce(q, ''))) > 0 or cardinality(coalesce(tag_filter, '{}')) > 0)
    and (
      length(btrim(coalesce(q, ''))) = 0
      or r.title ilike term.pattern
      or r.ingredients::text ilike term.pattern
      or array_to_string(r.tags, ' ') ilike term.pattern
    )
    and r.tags @> coalesce(tag_filter, '{}')
  order by r.updated_at desc
  limit 50;
$$;

revoke execute on function public.search_recipes(text, text[]) from public, anon;
grant execute on function public.search_recipes(text, text[]) to authenticated;
