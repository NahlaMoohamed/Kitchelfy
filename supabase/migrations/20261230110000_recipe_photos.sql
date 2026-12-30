-- A private store for recipe photos. Each file is saved as
-- <household id>/<random id>.jpg, so the first folder says who may use it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-photos', 'recipe-photos', false, 2097152, array['image/jpeg']);

-- Members can add, see and delete. Without an update policy, a file is never overwritten.
create policy "members see recipe photos" on storage.objects for select to authenticated
  using (bucket_id = 'recipe-photos'
    and (storage.foldername(name))[1] in (select id::text from private.my_household_ids() as id));
create policy "members add recipe photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-photos'
    and (storage.foldername(name))[1] in (select id::text from private.my_household_ids() as id));
create policy "members delete recipe photos" on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-photos'
    and (storage.foldername(name))[1] in (select id::text from private.my_household_ids() as id));
