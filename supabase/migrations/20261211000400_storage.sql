-- Photo storage: public read, owner-only writes under "<user id>/...".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listing-photos', 'listing-photos', true, 8388608,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('avatars', 'avatars', true, 2097152,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Photos: owner uploads" on storage.objects
for insert to authenticated
with check (bucket_id in ('listing-photos', 'avatars')
            and (storage.foldername(name))[1] = (select auth.uid())::text
            and (select public.is_real_user()));
create policy "Photos: owner updates" on storage.objects
for update to authenticated
using (bucket_id in ('listing-photos', 'avatars') and owner_id = (select auth.uid())::text)
with check (bucket_id in ('listing-photos', 'avatars')
            and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Photos: owner deletes" on storage.objects
for delete to authenticated
using (bucket_id in ('listing-photos', 'avatars') and owner_id = (select auth.uid())::text);
