-- Marks recipes as cakes, which are suggested on birthdays.
alter table public.recipes add column is_cake boolean not null default false;
-- People may only change the columns that are listed for them.
grant update (is_cake) on public.recipes to authenticated;

-- save_recipe gets the mark too. Without p_is_cake, a recipe keeps the mark it
-- has, so a phone that still runs the older app doesn't remove it.
drop function public.save_recipe(uuid, uuid, text, jsonb, jsonb, integer, integer, text, text);

create function public.save_recipe(
  p_household_id uuid, p_recipe_id uuid, p_title text, p_ingredients jsonb, p_steps jsonb,
  p_time_minutes integer default null, p_servings integer default null,
  p_source_url text default null, p_source_platform text default null,
  p_is_cake boolean default null)
returns uuid
language plpgsql set search_path = ''
as $$
declare
  recipe uuid := p_recipe_id;
  household uuid := p_household_id;
begin
  if recipe is null then
    insert into public.recipes
      (household_id, created_by, title, time_minutes, servings, source_url, source_platform, is_cake)
    values (household, (select auth.uid()), btrim(p_title), p_time_minutes, p_servings,
            p_source_url, p_source_platform, coalesce(p_is_cake, false))
    returning id into recipe;
  else
    update public.recipes
    set title = btrim(p_title), time_minutes = p_time_minutes, servings = p_servings,
        source_url = p_source_url, source_platform = p_source_platform,
        is_cake = coalesce(p_is_cake, is_cake)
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

revoke all on function public.save_recipe(uuid, uuid, text, jsonb, jsonb, integer, integer, text, text, boolean)
  from public, anon;
grant execute on function public.save_recipe(uuid, uuid, text, jsonb, jsonb, integer, integer, text, text, boolean)
  to authenticated;
