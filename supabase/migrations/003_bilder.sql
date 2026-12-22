-- Bilder: adresserna går inte att gissa, men den som har en bildadress kan öppna bilden
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('resebilder','resebilder',true,4000000,array['image/jpeg']);
create function public.can_photo(n text) returns boolean language plpgsql stable security definer set search_path='' as $$begin
 if n !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' then return false;end if;return coalesce(public.trip_role(split_part(n,'/',1)::uuid),'') in('owner','editor');end$$;
revoke execute on function public.can_photo(text) from public,anon;grant execute on function public.can_photo(text) to authenticated;
create policy resebilder_in on storage.objects for insert to authenticated with check(bucket_id='resebilder' and public.can_photo(name));
create policy resebilder_se on storage.objects for select to authenticated using(bucket_id='resebilder' and public.can_photo(name));
create policy resebilder_bort on storage.objects for delete to authenticated using(bucket_id='resebilder' and public.can_photo(name));
