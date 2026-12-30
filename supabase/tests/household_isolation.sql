-- Household isolation test.
--
-- Run it in the Supabase SQL Editor: paste the whole file and press Run.
-- It creates made-up people and households, attacks one household from another,
-- and lists every check with PASS or FAIL. All test data is rolled back inside
-- the function, before the results are shown. Failures are listed first.

create or replace function pg_temp.household_isolation_test()
returns table (result text, "check" text, detail text)
language plpgsql
as $test$
declare
  ann  constant uuid := gen_random_uuid(); -- owner of household A
  amal constant uuid := gen_random_uuid(); -- member of household A
  bob  constant uuid := gen_random_uuid(); -- owner of household B, the attacker
  cora constant uuid := gen_random_uuid(); -- signed in, no household
  dan  constant uuid := gen_random_uuid(); -- has not confirmed the email address
  house_a uuid;
  house_b uuid;
  loc_a uuid; store_a uuid; product_a uuid; purchase_a uuid; line_a uuid; item_a uuid;
  recipe_a uuid; product_b uuid; item_b uuid; recipe_b uuid;
  open_code text; old_code text; amal_code text;
  cora_invite uuid; dan_invite uuid; other_invite uuid; old_invite uuid;
  before_attack text;
  after_attack text;
  results text[] := '{}';   -- survives the rollback below
  tables constant text[] := array['profiles', 'households', 'household_members', 'invites',
    'locations', 'stores', 'products', 'purchases', 'purchase_lines', 'pantry_items',
    'recipes', 'recipe_ingredients', 'recipe_steps', 'recipe_favorites', 'birthdays'];
  own_filter text;
  t text;
  c record;
  n bigint;
  outcome text;
begin
  begin -- everything in this block is rolled back

    -- Set up, using the same functions as the app ---------------------------
    insert into auth.users (id, email, aud, role)
    values (ann, ann || '@example.test', 'authenticated', 'authenticated'),
           (amal, amal || '@example.test', 'authenticated', 'authenticated'),
           (bob, bob || '@example.test', 'authenticated', 'authenticated'),
           (cora, cora || '@example.test', 'authenticated', 'authenticated'),
           (dan, dan || '@example.test', 'authenticated', 'authenticated');
    update auth.users set email_confirmed_at = now() where id in (ann, amal, bob, cora);

    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', ann, 'role', 'authenticated')::text, true);
    house_a := public.create_household('Test household A', array['Fridge', 'Freezer']);
    amal_code := public.create_invite(house_a, 'Amal');
    open_code := public.create_invite(house_a);
    old_code := public.create_invite(house_a);
    old_invite := public.create_email_invite(house_a, cora || '@example.test');
    select id into loc_a from public.locations where household_id = house_a and name = 'Fridge';
    item_a := public.add_pantry_item(house_a, 'Milk', 'dairy_eggs', 1, 'l', loc_a,
                                     current_date + 2, 7.50, 'Corner shop', current_date);
    select product_id, purchase_line_id into product_a, line_a from public.pantry_items where id = item_a;
    select purchase_id into purchase_a from public.purchase_lines where id = line_a;
    select id into store_a from public.stores where household_id = house_a;
    insert into public.recipes (household_id, created_by, title) values (house_a, ann, 'Soup')
      returning id into recipe_a;
    insert into public.recipe_ingredients (household_id, recipe_id, product_id, name, quantity, unit, position)
      values (house_a, recipe_a, product_a, 'Milk', 1, 'cup', 1);
    insert into public.recipe_steps (household_id, recipe_id, step_no, instruction)
      values (house_a, recipe_a, 1, 'Heat');
    insert into public.recipe_favorites (user_id, recipe_id, household_id) values (ann, recipe_a, house_a);

    insert into public.birthdays (user_id, birthday) values (ann, '1990-05-17');

    insert into storage.objects (bucket_id, name) values ('recipe-photos', house_a || '/soup.jpg');
    -- Lets this test try deleting files, as Supabase's own storage service does.
    perform set_config('storage.allow_delete_query', 'true', true);

    perform set_config('request.jwt.claims', json_build_object('sub', amal, 'role', 'authenticated')::text, true);
    perform public.redeem_invite(amal_code);

    perform set_config('request.jwt.claims', json_build_object('sub', bob, 'role', 'authenticated')::text, true);
    house_b := public.create_household('Test household B');
    item_b := public.add_pantry_item(house_b, 'Rice', 'grains_pasta', 2, 'kg');
    select product_id into product_b from public.pantry_items where id = item_b;
    insert into public.recipes (household_id, created_by, title) values (house_b, bob, 'Rice')
      returning id into recipe_b;

    reset role;
    update public.invites set expires_at = now() - interval '1 minute'
    where code_hash = encode(sha256(convert_to(replace(old_code, '-', ''), 'UTF8')), 'hex');
    -- Moved to another address, so that the next invite doesn't replace it.
    update public.invites set expires_at = now() - interval '1 minute', email = 'old@example.test'
    where id = old_invite;
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', ann, 'role', 'authenticated')::text, true);
    cora_invite := public.create_email_invite(house_a, ' ' || upper(cora || '@example.test'));
    dan_invite := public.create_email_invite(house_a, dan || '@example.test');
    other_invite := public.create_email_invite(house_a, 'other@example.test');
    reset role;
    update public.invites set email = cora || '@example.test' where id = old_invite;

    -- Every table in the public schema must be protected ---------------------
    for c in
      select k.relname, k.relrowsecurity,
             has_table_privilege('anon', k.oid, 'select, insert, update, delete, truncate')
               or has_any_column_privilege('anon', k.oid, 'select, insert, update') as anon_access,
             has_table_privilege('authenticated', k.oid, 'truncate') as can_truncate
      from pg_class k
      where k.relnamespace = 'public'::regnamespace and k.relkind in ('r', 'p')
      order by k.relname
    loop
      results := results || format('%s|%s: row-level security is on, no signed-out access|',
        case when c.relrowsecurity and not c.anon_access and not c.can_truncate then 'PASS' else 'FAIL' end,
        c.relname);
    end loop;

    -- Snapshot household A, to compare after the attacks ----------------------
    before_attack := '';
    foreach t in array tables loop
      own_filter := case t when 'profiles' then format('id in (%L, %L)', ann, amal)
                           when 'birthdays' then format('user_id in (%L, %L)', ann, amal)
                           when 'households' then format('id = %L', house_a)
                           else format('household_id = %L', house_a) end;
      execute format('select %L || coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from public.%I x where %s',
                     before_attack, ',', 'empty', t, own_filter) into before_attack;
    end loop;

    -- Household A sees its rows; Bob and Cora see none and change none --------
    foreach t in array tables loop
      own_filter := case t when 'profiles' then format('id in (%L, %L)', ann, amal)
                           when 'birthdays' then format('user_id in (%L, %L)', ann, amal)
                           when 'households' then format('id = %L', house_a)
                           else format('household_id = %L', house_a) end;
      set local role authenticated;

      perform set_config('request.jwt.claims', json_build_object('sub', ann, 'role', 'authenticated')::text, true);
      execute format('select count(*) from (select 1 from public.%I where %s) x', t, own_filter) into n;
      results := results || format('%s|%s: household A can see its own rows|%s visible',
                                   case when n > 0 then 'PASS' else 'FAIL' end, t, n);

      for c in select * from (values ('household B', bob), ('someone with no household', cora)) v(who, id) loop
        perform set_config('request.jwt.claims', json_build_object('sub', c.id, 'role', 'authenticated')::text, true);
        execute format('select count(*) from (select 1 from public.%I where %s) x', t, own_filter) into n;
        results := results || format('%s|%s: %s cannot see household A|%s visible',
                                     case when n = 0 then 'PASS' else 'FAIL' end, t, c.who, n);
      end loop;

      perform set_config('request.jwt.claims', json_build_object('sub', bob, 'role', 'authenticated')::text, true);
      begin
        execute format('delete from public.%I where %s', t, own_filter);
        get diagnostics n = row_count;
        outcome := n || ' rows deleted';
      exception when insufficient_privilege then
        n := 0; outcome := 'permission denied';
      end;
      results := results || format('%s|%s: household B cannot delete household A''s rows|%s',
                                   case when n = 0 then 'PASS' else 'FAIL' end, t, outcome);
      reset role;
    end loop;

    -- Attacks. Each must be refused or change nothing. "allowed" lists the
    -- error codes that count as a refusal; an empty result also counts.
    --   42501 = blocked by permissions or row-level security
    --   23503 = the database refused to link rows of two households
    --   P0001 = refused by one of our functions
    for c in
      select * from (values
        (bob, 'update a profile in household A', '42501',
          format('update public.profiles set display_name = %L where id = %L', 'x', ann)),
        (bob, 'change a birthday in household A', '42501',
          format('update public.birthdays set birthday = %L where user_id = %L', '2000-01-01', ann)),
        (bob, 'add a birthday for someone in household A', '42501',
          format('insert into public.birthdays (user_id, birthday) values (%L, %L)', amal, '2000-01-01')),
        (bob, 'rename household A', '42501',
          format('update public.households set name = %L where id = %L', 'x', house_a)),
        (bob, 'rename a location in household A', '42501',
          format('update public.locations set name = %L where id = %L', 'x', loc_a)),
        (bob, 'rename a store in household A', '42501',
          format('update public.stores set name = %L where id = %L', 'x', store_a)),
        (bob, 'rename a product in household A', '42501',
          format('update public.products set name = %L where id = %L', 'x', product_a)),
        (bob, 'change a purchase date in household A', '42501',
          format('update public.purchases set purchased_on = %L where id = %L', '2020-01-01', purchase_a)),
        (bob, 'change a price in household A', '42501',
          format('update public.purchase_lines set price_aed = 1 where id = %L', line_a)),
        (bob, 'mark household A''s item as used', '42501',
          format('update public.pantry_items set status = %L where id = %L', 'used', item_a)),
        (bob, 'change a recipe in household A', '42501',
          format('update public.recipes set title = %L where id = %L', 'x', recipe_a)),
        (bob, 'change an ingredient in household A', '42501',
          format('update public.recipe_ingredients set name = %L where recipe_id = %L', 'x', recipe_a)),
        (bob, 'change a step in household A', '42501',
          format('update public.recipe_steps set instruction = %L where recipe_id = %L', 'x', recipe_a)),

        (bob, 'add themselves to household A', '42501',
          format('insert into public.household_members (household_id, user_id, role) values (%L, %L, %L)', house_a, bob, 'owner')),
        (bob, 'add an invite to household A', '42501',
          format('insert into public.invites (household_id, code_hash) values (%L, %L)', house_a, 'x')),
        (bob, 'add a location to household A', '42501',
          format('insert into public.locations (household_id, name) values (%L, %L)', house_a, 'x')),
        (bob, 'add a store to household A', '42501',
          format('insert into public.stores (household_id, name) values (%L, %L)', house_a, 'x')),
        (bob, 'add a product to household A', '42501',
          format('insert into public.products (household_id, name) values (%L, %L)', house_a, 'x')),
        (bob, 'add a purchase to household A', '42501',
          format('insert into public.purchases (household_id, purchased_on) values (%L, current_date)', house_a)),
        (bob, 'add a purchase line to household A', '42501',
          format('insert into public.purchase_lines (household_id, purchase_id, product_id, quantity, unit) values (%L, %L, %L, 1, %L)', house_a, purchase_a, product_a, 'l')),
        (bob, 'add an item to household A', '42501',
          format('insert into public.pantry_items (household_id, product_id, quantity, unit) values (%L, %L, 1, %L)', house_a, product_a, 'l')),
        (bob, 'add a recipe to household A', '42501',
          format('insert into public.recipes (household_id, created_by, title) values (%L, %L, %L)', house_a, bob, 'x')),
        (bob, 'add an ingredient to household A', '42501',
          format('insert into public.recipe_ingredients (household_id, recipe_id, name, unit, position) values (%L, %L, %L, %L, 9)', house_a, recipe_a, 'x', 'to_taste')),
        (bob, 'add a step to household A', '42501',
          format('insert into public.recipe_steps (household_id, recipe_id, step_no, instruction) values (%L, %L, 9, %L)', house_a, recipe_a, 'x')),
        (bob, 'favorite a recipe of household A', '42501',
          format('insert into public.recipe_favorites (user_id, recipe_id, household_id) values (%L, %L, %L)', bob, recipe_a, house_a)),

        (bob, 'put their own item in household A''s location', '23503',
          format('update public.pantry_items set location_id = %L where id = %L', loc_a, item_b)),
        (bob, 'link their own item to household A''s product', '23503',
          format('update public.pantry_items set product_id = %L where id = %L', product_a, item_b)),
        (bob, 'link their own item to household A''s purchase', '23503',
          format('update public.pantry_items set purchase_line_id = %L where id = %L', line_a, item_b)),
        (bob, 'link their own purchase to household A''s store', '23503',
          format('insert into public.purchases (household_id, store_id, purchased_on) values (%L, %L, current_date)', house_b, store_a)),
        (bob, 'add their own line to household A''s purchase', '23503',
          format('insert into public.purchase_lines (household_id, purchase_id, product_id, quantity, unit) values (%L, %L, %L, 1, %L)', house_b, purchase_a, product_b, 'l')),
        (bob, 'add their own step to household A''s recipe', '23503',
          format('insert into public.recipe_steps (household_id, recipe_id, step_no, instruction) values (%L, %L, 9, %L)', house_b, recipe_a, 'x')),
        (bob, 'use household A''s product in their recipe', '23503',
          format('insert into public.recipe_ingredients (household_id, recipe_id, product_id, name, unit, position) values (%L, %L, %L, %L, %L, 1)', house_b, recipe_b, product_a, 'x', 'to_taste')),
        (bob, 'move their own item into household A', '42501',
          format('update public.pantry_items set household_id = %L where id = %L', house_a, item_b)),

        (bob, 'create an invite for household A', 'P0001',
          format('select public.create_invite(%L)', house_a)),
        (bob, 'remove a member of household A', 'P0001',
          format('select public.remove_member(%L, %L)', house_a, amal)),
        (bob, 'take ownership of household A', 'P0001',
          format('select public.transfer_ownership(%L, %L)', house_a, bob)),
        (bob, 'delete household A by leaving it', 'P0001',
          format('select public.leave_household(%L, true)', house_a)),
        (bob, 'add an item to household A through the app function', '42501',
          format('select public.add_pantry_item(%L, %L, %L, 1, %L)', house_a, 'x', 'other', 'l')),
        (bob, 'use items of household A by cooking', 'P0001',
          format('select public.use_pantry_items(%L)', jsonb_build_array(jsonb_build_object('id', item_a, 'quantity', 1)))),
        (bob, 'undo cooking in household A', 'P0001',
          format('select public.use_pantry_items(%L, true)', jsonb_build_array(jsonb_build_object('id', item_a, 'quantity', 1)))),
        (bob, 'import items into household A', '42501',
          format('select public.import_pantry_items(%L, %L)', house_a, '[{"name": "x", "quantity": 1, "unit": "g"}]')),
        (bob, 'add a location to household A by importing', '42501',
          format('select public.import_pantry_items(%L, %L)', house_a,
                 '[{"name": "x", "quantity": 1, "unit": "g", "location": "Fridge"}]')),
        (bob, 'edit an item of household A through the app function', 'P0001',
          format('select public.update_pantry_item(%L, %L, %L, 1, %L)', item_a, 'x', 'other', 'l')),
        (bob, 'delete an item of household A through the app function', 'P0001',
          format('select public.delete_pantry_item(%L)', item_a)),
        (bob, 'add a recipe to household A through the app function', '42501',
          format('select public.save_recipe(%L, null, %L, %L, %L)', house_a, 'x', '[]', '[]')),
        (bob, 'edit a recipe of household A through the app function', 'P0001',
          format('select public.save_recipe(%L, %L, %L, %L, %L)', house_b, recipe_a, 'x', '[]', '[]')),
        (bob, 'delete a recipe of household A', '42501',
          format('delete from public.recipes where id = %L', recipe_a)),
        (bob, 'see a photo of household A', '42501',
          format('select 1 from storage.objects where name = %L', house_a || '/soup.jpg')),
        (bob, 'add a photo to household A', '42501',
          format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'recipe-photos', house_a || '/x.jpg')),
        (bob, 'replace a photo of household A', '42501',
          format('update storage.objects set metadata = %L where name = %L', '{}', house_a || '/soup.jpg')),
        (bob, 'delete a photo of household A', '42501',
          format('delete from storage.objects where name = %L', house_a || '/soup.jpg')),
        (cora, 'see any recipe photo', '42501',
          format('select 1 from storage.objects where bucket_id = %L', 'recipe-photos')),
        (bob, 'join a second household', 'P0001',
          format('select public.redeem_invite(%L)', open_code)),
        (ann, 'read invite code hashes', '42501',
          'select code_hash from public.invites'),

        (cora, 'join with a used code', 'P0001', format('select public.redeem_invite(%L)', amal_code)),
        (cora, 'join with an expired code', 'P0001', format('select public.redeem_invite(%L)', old_code)),
        (cora, 'join with a made-up code', 'P0001', format('select public.redeem_invite(%L)', 'AAAAA-AAAAA')),

        (cora, 'accept an email invite for someone else', 'P0001',
          format('select public.accept_invite(%L)', other_invite)),
        (cora, 'accept an expired email invite', 'P0001', format('select public.accept_invite(%L)', old_invite)),
        (cora, 'see email invites for someone else or expired ones', '42501',
          format('select 1 from public.my_invites() where id <> %L', cora_invite)),
        (dan, 'see an invite before confirming the address', '42501', 'select 1 from public.my_invites()'),
        (dan, 'accept an invite before confirming the address', 'P0001',
          format('select public.accept_invite(%L)', dan_invite)),
        (bob, 'see the email invites of household A', '42501', 'select 1 from public.my_invites()'),
        (bob, 'read the invited addresses of household A', '42501', 'select email from public.invites'),
        (bob, 'invite an address to household A', 'P0001',
          format('select public.create_email_invite(%L, %L)', house_a, 'x@example.test')),
        (amal, 'invite an address as a member', 'P0001',
          format('select public.create_email_invite(%L, %L)', house_a, 'x@example.test')),

        (amal, 'invite people as a member', 'P0001', format('select public.create_invite(%L)', house_a)),
        (amal, 'remove the owner as a member', 'P0001', format('select public.remove_member(%L, %L)', house_a, ann)),
        (amal, 'make themselves owner', '42501',
          format('update public.household_members set role = %L where user_id = %L', 'owner', amal)),
        (amal, 'rename the household as a member', '42501',
          format('update public.households set name = %L where id = %L', 'x', house_a)),
        (amal, 'see the invites as a member', '42501', 'select id from public.invites'),
        (amal, 'see Ann''s favorites', '42501',
          format('select 1 from public.recipe_favorites where user_id = %L', ann)),
        (amal, 'see Ann''s birthday', '42501',
          format('select 1 from public.birthdays where user_id = %L', ann)),
        (amal, 'delete purchase history', '42501', 'delete from public.purchase_lines'),
        (ann, 'leave while others remain without an owner', 'P0001',
          format('select public.leave_household(%L)', house_a)),
        (ann, 'delete the owner''s account while others remain', 'P0001',
          'select public.delete_my_account()')
      ) v(who, what, allowed, attack)
    loop
      begin
        set local role authenticated;
        perform set_config('request.jwt.claims', json_build_object('sub', c.who, 'role', 'authenticated')::text, true);
        execute c.attack;
        get diagnostics n = row_count;
        -- Undo an attack that worked, so that it cannot affect later checks.
        raise exception using errcode = 'KT001', message = n::text;
      exception
        when sqlstate 'KT001' then
          n := sqlerrm::bigint;
          outcome := n || ' rows affected';
        when others then
          n := case when sqlstate = c.allowed then 0 else 1 end;
          outcome := sqlstate || ' ' || replace(sqlerrm, '|', '/');
      end;
      reset role;
      results := results || format('%s|%s cannot %s|%s',
        case when n = 0 then 'PASS' else 'FAIL' end,
        case c.who when bob then 'household B' when ann then 'the owner' when amal then 'a member'
                   else 'someone with no household' end,
        c.what, outcome);
    end loop;

    -- Household A is exactly as it was ---------------------------------------
    after_attack := '';
    foreach t in array tables loop
      own_filter := case t when 'profiles' then format('id in (%L, %L)', ann, amal)
                           when 'birthdays' then format('user_id in (%L, %L)', ann, amal)
                           when 'households' then format('id = %L', house_a)
                           else format('household_id = %L', house_a) end;
      execute format('select %L || coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from public.%I x where %s',
                     after_attack, ',', 'empty', t, own_filter) into after_attack;
    end loop;
    results := results || format('%s|household A''s data is unchanged after every attack|',
                                 case when before_attack = after_attack then 'PASS' else 'FAIL' end);

    -- What should work does work ----------------------------------------------
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', amal, 'role', 'authenticated')::text, true);
    update public.pantry_items set status = 'used' where id = item_a;
    select count(*) into n from public.pantry_items i
      join public.purchase_lines l on l.id = i.purchase_line_id
      where i.id = item_a and i.closed_at is not null and l.price_aed = 7.50;
    results := results || format('%s|a member can mark an item used, and its purchase history stays|',
                                 case when n = 1 then 'PASS' else 'FAIL' end);

    perform public.save_recipe(house_a, recipe_a, 'Better soup',
      '[{"name": "Milk", "quantity": 2, "unit": "cup"}, {"name": "Salt", "quantity": null, "unit": "to_taste"}]',
      '[{"instruction": "Heat"}, {"instruction": "Stir", "timer_seconds": 60}]');
    select count(*) into n from public.recipes r
      join public.recipe_ingredients i on i.recipe_id = r.id
      join public.recipe_steps s on s.recipe_id = r.id
      where r.id = recipe_a and r.title = 'Better soup';
    results := results || format('%s|a member can replace a recipe with its ingredients and steps|',
                                 case when n = 4 then 'PASS' else 'FAIL' end);

    declare
      flour uuid := public.add_pantry_item(house_a, 'Flour', 'baking', 1, 'kg');
      egg uuid := public.add_pantry_item(house_a, 'Egg', 'dairy_eggs', 2, 'piece');
      used jsonb := jsonb_build_array(jsonb_build_object('id', flour, 'quantity', 0.25),
                                      jsonb_build_object('id', egg, 'quantity', 2));
      after_use text;
      after_undo text;
    begin
      perform public.use_pantry_items(used);
      select string_agg(quantity::float || status, ' ' order by quantity) into after_use
        from public.pantry_items where id in (flour, egg);
      perform public.use_pantry_items(used, true);
      select string_agg(quantity::float || status, ' ' order by quantity) into after_undo
        from public.pantry_items where id in (flour, egg);
      results := results || format('%s|cooking takes amounts off the pantry, and undo brings them back|%s, %s',
        case when after_use = '0.75active 2used' and after_undo = '1active 2active' then 'PASS' else 'FAIL' end,
        after_use, after_undo);
    end;

    perform public.import_pantry_items(house_a, '[
      {"name": "milk", "quantity": 2, "unit": "l", "location": "FRIDGE"},
      {"name": "Beans", "quantity": 3, "unit": "pack", "location": "Garage"}]');
    select count(*) into n from public.pantry_items i
      join public.products p on p.id = i.product_id join public.locations l on l.id = i.location_id
      where i.household_id = house_a and i.purchase_line_id is null
        and (p.name, p.category::text, l.name) in (('Milk', 'dairy_eggs', 'Fridge'), ('Beans', 'other', 'Garage'));
    results := results || format('%s|a member can import items, and known names and locations are reused|',
                                 case when n = 2 then 'PASS' else 'FAIL' end);

    select count(*) into n from storage.objects where name = house_a || '/soup.jpg';
    results := results || format('%s|a member can see the household''s recipe photos|',
                                 case when n = 1 then 'PASS' else 'FAIL' end);

    perform public.delete_pantry_item(
      public.add_pantry_item(house_a, 'Mistake', 'other', 1, 'pack', null, null, 99, null, current_date));
    select count(*) into n from public.purchase_lines where household_id = house_a;
    results := results || format('%s|deleting a mistake removes its price and nothing else|',
                                 case when n = 1 then 'PASS' else 'FAIL' end);

    perform set_config('request.jwt.claims', json_build_object('sub', ann, 'role', 'authenticated')::text, true);
    perform public.remove_member(house_a, amal);
    perform set_config('request.jwt.claims', json_build_object('sub', amal, 'role', 'authenticated')::text, true);
    select count(*) into n from public.pantry_items where household_id = house_a;
    results := results || format('%s|a removed member loses access at once|%s visible',
                                 case when n = 0 then 'PASS' else 'FAIL' end, n);

    perform set_config('request.jwt.claims', json_build_object('sub', cora, 'role', 'authenticated')::text, true);
    perform public.accept_invite(cora_invite);
    select count(*) into n from public.pantry_items where household_id = house_a;
    results := results || format('%s|someone invited by email can join with that address|%s visible',
                                 case when n > 0 then 'PASS' else 'FAIL' end, n);
    reset role;

    raise exception using errcode = 'KT000', message = 'roll back the test data';
  exception
    when sqlstate 'KT000' then null; -- finished; the test data is now gone
    when others then
      results := results || format('FAIL|the test stopped early|%s %s', sqlstate, replace(sqlerrm, '|', '/'));
  end;

  select count(*) into n from auth.users where id in (ann, amal, bob, cora, dan);
  results := results || format('%s|all test data was rolled back|%s test logins left',
                               case when n = 0 then 'PASS' else 'FAIL' end, n);

  return query
    with rows as (
      select split_part(r, '|', 1) as res, split_part(r, '|', 2) as chk, split_part(r, '|', 3) as det, pos
      from unnest(results) with ordinality as u(r, pos)
    )
    select s.res, s.chk, s.det from (
      select case when bool_and(res = 'PASS') then 'ALL PASSED' else 'FAILED' end as res,
             count(*) filter (where res = 'PASS') || ' of ' || count(*) || ' checks passed' as chk,
             '' as det, 0 as grp, 0::bigint as pos
      from rows
      union all
      select res, chk, det, case res when 'FAIL' then 1 else 2 end, pos from rows
    ) s order by s.grp, s.pos;
end
$test$;

select * from pg_temp.household_isolation_test();
