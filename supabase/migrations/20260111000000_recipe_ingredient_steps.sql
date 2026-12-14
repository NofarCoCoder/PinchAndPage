-- Which step each ingredient is used in, chosen in the recipe editor.
alter table public.recipes
  add column if not exists ingredient_steps jsonb;

alter table public.recipes drop constraint if exists recipes_ingredient_steps_check;
alter table public.recipes
  add constraint recipes_ingredient_steps_check check (
    ingredient_steps is null
    or (jsonb_typeof(ingredient_steps) = 'array' and jsonb_array_length(ingredient_steps) <= 200)
  );

comment on column public.recipes.ingredient_steps is
  'Step each ingredient is used in, in ingredient order: a step number (1-based), 0 = not tied to one step, null = worked out from the step text.';
