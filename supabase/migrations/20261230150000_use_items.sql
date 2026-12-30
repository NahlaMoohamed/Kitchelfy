-- Takes what a recipe used off the pantry, in one go. Runs as the caller, so
-- row-level security applies.
--
-- p_used: [{"id": "...", "quantity": 0.1}, ...], in each item's own unit.
-- An item that has nothing left is marked as used up and keeps its last
-- quantity, so that p_undo can bring everything back.
create function public.use_pantry_items(p_used jsonb, p_undo boolean default false)
returns void
language plpgsql set search_path = ''
as $$
declare
  part record;
begin
  -- In a fixed order, so that two people doing this at once don't block each other.
  for part in
    select * from jsonb_to_recordset(p_used) as list (id uuid, quantity numeric) order by id
  loop
    if part.quantity is null or part.quantity <= 0 then
      raise exception 'bad_quantity';
    end if;
    if p_undo then
      update public.pantry_items i
      set quantity = case when i.status = 'active' then i.quantity + part.quantity else i.quantity end,
          status = 'active'
      where i.id = part.id;
    else
      update public.pantry_items i
      set quantity = case when i.quantity - part.quantity >= 0.001 then i.quantity - part.quantity else i.quantity end,
          status = case when i.quantity - part.quantity >= 0.001 then 'active' else 'used' end
      where i.id = part.id and i.status = 'active';
    end if;
    if not found then
      raise exception 'item_not_found';
    end if;
  end loop;
end
$$;

revoke all on function public.use_pantry_items(jsonb, boolean) from public, anon;
grant execute on function public.use_pantry_items(jsonb, boolean) to authenticated;
