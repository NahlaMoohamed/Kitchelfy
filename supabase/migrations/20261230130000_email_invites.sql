-- Invites by email. The person logs in with the invited address and sees the
-- invite, so they don't need a code. Supabase only lets someone log in after
-- they have proved that the address is theirs.

alter table public.invites
  alter column code_hash drop not null,
  add column email text check (email = lower(btrim(email)) and email like '_%@_%' and char_length(email) <= 254),
  add check (code_hash is not null or email is not null);
create index invites_email_idx on public.invites (email) where email is not null;
-- Like the rest of the invite, only the owner can read it.
grant select (email) on public.invites to authenticated;

-- The caller's own address, once confirmed. Otherwise null.
create function private.my_email()
returns text
language sql stable security definer set search_path = ''
as $$
  select lower(email) from auth.users where id = (select auth.uid()) and email_confirmed_at is not null
$$;

-- Saves the invite. The app sends the email. A new invite to the same address
-- replaces the earlier one.
create function public.create_email_invite(p_household_id uuid, p_email text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.require_owner(p_household_id);
  address text := lower(btrim(p_email));
  invite uuid;
begin
  if exists (select 1 from public.household_members m join auth.users u on u.id = m.user_id
             where m.household_id = p_household_id and lower(u.email) = address) then
    raise exception 'already_member';
  end if;
  delete from public.invites
  where household_id = p_household_id and email = address and used_at is null;
  insert into public.invites (household_id, email, created_by) values (p_household_id, address, me)
  returning id into invite;
  return invite;
end
$$;

-- The open invites for the caller's address, with the names to show.
create function public.my_invites()
returns table (id uuid, household_name text, invited_by text)
language sql stable security definer set search_path = ''
as $$
  select i.id, h.name, coalesce(p.display_name, '')
  from public.invites i
  join public.households h on h.id = i.household_id
  left join public.profiles p on p.id = i.created_by
  where i.email = private.my_email() and i.used_at is null and i.expires_at > now()
  order by i.created_at desc
$$;

create function public.accept_invite(p_invite_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.require_no_household();
  joined uuid;
begin
  update public.invites set used_at = now()
  where id = p_invite_id and email = private.my_email() and used_at is null and expires_at > now()
  returning household_id into joined;
  if joined is null then
    raise exception 'invalid_invite'; -- same answer for someone else's, used and expired
  end if;
  insert into public.household_members (household_id, user_id, role) values (joined, me, 'member');
  return joined;
end
$$;

revoke all on function private.my_email() from public, anon, authenticated;
revoke all on function public.create_email_invite(uuid, text), public.my_invites(), public.accept_invite(uuid)
  from public, anon;
grant execute on function public.create_email_invite(uuid, text), public.my_invites(), public.accept_invite(uuid)
  to authenticated;
