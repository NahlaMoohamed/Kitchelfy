-- "Delete, added by mistake": removes an item together with its price, so that a
-- typing mistake does not stay in the spending totals. Items that were really
-- used or wasted are closed instead, and keep their purchase history.
--
-- "security definer" because members have no delete permission on these tables,
-- so the function checks the caller's household itself.
create function public.delete_pantry_item(p_item_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  line uuid;
  purchase uuid;
begin
  delete from public.pantry_items
  where id = p_item_id and household_id in (select private.my_household_ids())
  returning purchase_line_id into line;
  if not found then
    raise exception 'item_not_found';
  end if;

  -- Keep the line while another item came from it, and the purchase while it
  -- has other lines, as a scanned receipt will have.
  delete from public.purchase_lines l
  where l.id = line and not exists (select 1 from public.pantry_items where purchase_line_id = line)
  returning l.purchase_id into purchase;
  delete from public.purchases p
  where p.id = purchase and not exists (select 1 from public.purchase_lines where purchase_id = purchase);
end
$$;

revoke all on function public.delete_pantry_item(uuid) from public, anon;
grant execute on function public.delete_pantry_item(uuid) to authenticated;
