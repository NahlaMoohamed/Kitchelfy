-- Saves a recipe with its ingredients and steps in one go, so that a lost
-- connection never leaves half a recipe. Runs as the caller, so row-level
-- security applies. Without p_recipe_id it adds a new recipe.
--
-- p_ingredients: [{"name": "Rice", "quantity": 100, "unit": "g"}, ...]
-- p_steps:       [{"instruction": "Simmer", "timer_seconds": 600}, ...]
-- Both are saved in the order given.
create function public.save_recipe(
  p_household_id uuid, p_recipe_id uuid, p_title text, p_ingredients jsonb, p_steps jsonb,
  p_time_minutes integer default null, p_servings integer default null,
  p_source_url text default null, p_source_platform text default null)
returns uuid
language plpgsql set search_path = ''
as $$
declare
  recipe uuid := p_recipe_id;
  household uuid := p_household_id;
begin
  if recipe is null then
    insert into public.recipes
      (household_id, created_by, title, time_minutes, servings, source_url, source_platform)
    values (household, (select auth.uid()), btrim(p_title), p_time_minutes, p_servings,
            p_source_url, p_source_platform)
    returning id into recipe;
  else
    update public.recipes
    set title = btrim(p_title), time_minutes = p_time_minutes, servings = p_servings,
        source_url = p_source_url, source_platform = p_source_platform
    where id = recipe
    returning household_id into household;
    if not found then
      raise exception 'recipe_not_found';
    end if;
    delete from public.recipe_ingredients where recipe_id = recipe;
    delete from public.recipe_steps where recipe_id = recipe;
  end if;

  insert into public.recipe_ingredients (household_id, recipe_id, name, quantity, unit, position)
  select household, recipe, btrim(row ->> 'name'), (row ->> 'quantity')::numeric, row ->> 'unit', position
  from jsonb_array_elements(p_ingredients) with ordinality as list (row, position);

  insert into public.recipe_steps (household_id, recipe_id, step_no, instruction, timer_seconds)
  select household, recipe, position, btrim(row ->> 'instruction'), (row ->> 'timer_seconds')::integer
  from jsonb_array_elements(p_steps) with ordinality as list (row, position);

  return recipe;
end
$$;

revoke all on function public.save_recipe(uuid, uuid, text, jsonb, jsonb, integer, integer, text, text)
  from public, anon;
grant execute on function public.save_recipe(uuid, uuid, text, jsonb, jsonb, integer, integer, text, text)
  to authenticated;
