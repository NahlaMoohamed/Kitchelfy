-- Optional birthdays, for a greeting on Home. They have their own table because
-- profiles can be read by everyone in the household, and a birthday is private.
create table public.birthdays (
  user_id  uuid primary key references public.profiles (id) on delete cascade,
  birthday date not null check (birthday >= '1900-01-01')
);

alter table public.birthdays enable row level security;
revoke all on public.birthdays from public, anon, authenticated;
grant select, insert, update, delete on public.birthdays to authenticated;
create policy "own only" on public.birthdays for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
