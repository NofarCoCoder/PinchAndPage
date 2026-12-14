-- The color of a recipe's square in a cookbook's tile view.
alter table public.recipes
  add column if not exists tile_color text;

alter table public.recipes drop constraint if exists recipes_tile_color_check;
alter table public.recipes
  add constraint recipes_tile_color_check check (tile_color is null or tile_color ~ '^#[0-9A-Fa-f]{6}$');

comment on column public.recipes.tile_color is 'Color of the recipe''s square in a cookbook (#RRGGBB). Null = the dish photo, or a color picked from the title.';
