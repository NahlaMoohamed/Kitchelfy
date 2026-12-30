-- Adds many pantry items in one go, for importing a file. Either all of them
-- are saved or none. Runs as the caller, so row-level security applies.
--
-- p_items: [{"name": "Rice", "quantity": 2, "unit": "kg", "category": null,
--            "location": "Cupboard", "expiry_date": "2027-05-01",
--            "price_aed": 20, "store": "Lulu", "purchased_on": "2026-12-30"}, ...]
-- Locations are found by name, and added when they are new. Without a category,
-- a known product keeps the one it has.
create function public.import_pantry_items(p_household_id uuid, p_items jsonb)
returns integer
language plpgsql set search_path = ''
as $$
declare
  item record;
  place uuid;
  added integer := 0;
begin
  if jsonb_array_length(p_items) > 1000 then
    raise exception 'too_many_items';
  end if;
  for item in
    select * from jsonb_to_recordset(p_items) as list (
      name text, quantity numeric, unit text, category text, location text,
      expiry_date date, price_aed numeric, store text, purchased_on date)
  loop
    place := null;
    if btrim(item.location) <> '' then
      insert into public.locations as l (household_id, name) values (p_household_id, btrim(item.location))
      on conflict (household_id, lower(name)) do update set name = l.name
      returning id into place;
    end if;
    perform public.add_pantry_item(
      p_household_id, item.name,
      coalesce(item.category,
               (select p.category from public.products p
                where p.household_id = p_household_id and lower(p.name) = lower(btrim(item.name))),
               'other'),
      item.quantity, item.unit, place, item.expiry_date, item.price_aed, item.store, item.purchased_on);
    added := added + 1;
  end loop;
  return added;
end
$$;

revoke all on function public.import_pantry_items(uuid, jsonb) from public, anon;
grant execute on function public.import_pantry_items(uuid, jsonb) to authenticated;
