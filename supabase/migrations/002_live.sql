-- Live: hälsningar och bilder under resan
create table public.posts(id uuid primary key default gen_random_uuid(),trip_id uuid not null references public.trips on delete cascade,user_id uuid references public.profiles on delete set null,place text not null check(char_length(place) between 1 and 60),lat numeric(5,2) not null check(lat between -85 and 85),lon numeric(5,2) not null check(lon between -180 and 180),body text not null default '' check(char_length(body)<=1500),photos text[] not null default '{}' check(cardinality(photos)<=12),day date not null,created_at timestamptz not null default now());
create index on public.posts(trip_id,created_at desc);create index on public.posts(user_id);
alter table public.posts enable row level security;revoke all on public.posts from anon,authenticated;grant select on public.posts to authenticated;grant all on public.posts to service_role;
create policy po1 on public.posts for select to authenticated using(public.trip_role(trip_id) is not null);
create function public.add_post(t uuid,p jsonb) returns uuid language plpgsql security definer set search_path='' as $$declare i uuid;f text[];begin
 if coalesce(public.trip_role(t),'') not in('owner','editor') then raise exception 'Du kan inte lägga upp i den här resan';end if;
 if (select count(*) from public.posts where trip_id=t)>=500 then raise exception 'Resan kan ha högst 500 inlägg';end if;
 select coalesce(array_agg(x),'{}') into f from jsonb_array_elements_text(coalesce(p->'photos','[]')) x;
 if exists(select 1 from unnest(f) x where x !~ ('^'||t::text||'/[0-9a-f-]{36}\.jpg$')) then raise exception 'Bilden kan inte användas';end if;
 insert into public.posts(trip_id,user_id,place,lat,lon,body,photos,day) values(t,(select auth.uid()),left(trim(p->>'place'),60),(p->>'lat')::numeric,(p->>'lon')::numeric,left(coalesce(p->>'body',''),1500),f,(p->>'day')::date) returning id into i;return i;end$$;
create function public.delete_post(i uuid) returns text[] language plpgsql security definer set search_path='' as $$declare x public.posts;begin
 select * into x from public.posts where id=i;if coalesce(public.trip_role(x.trip_id),'') not in('owner','editor') then raise exception 'Du kan inte ta bort inlägget';end if;delete from public.posts where id=i;return x.photos;end$$;
create function public.posts_by_token(k text) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(p)-'user_id' order by p.created_at desc),'[]') from public.posts p join public.trips t on t.id=p.trip_id where t.shared and t.share_token=k$$;
-- bilder som läggs till automatiskt ska inte ta över Ångra
create or replace function public.save_trip(t uuid,d jsonb,base int,note text default '') returns int language plpgsql security definer set search_path='' as $$declare x public.trips;begin
 if coalesce(public.trip_role(t),'')not in('owner','editor') then raise exception 'Du kan inte ändra den här resan';end if;
 select * into x from public.trips where id=t for update;if x.rev<>base then raise exception 'KONFLIKT';end if;
 if note is distinct from '~bilder' then insert into public.trip_versions(trip_id,data,note) values(t,x.data,left(note,200));
 delete from public.trip_versions where trip_id=t and id not in(select id from public.trip_versions where trip_id=t order by id desc limit 50);end if;
 update public.trips set data=d,rev=rev+1,updated_at=now() where id=t;return base+1;end$$;
revoke execute on function public.add_post(uuid,jsonb),public.delete_post(uuid),public.posts_by_token(text) from public,anon,authenticated;
grant execute on function public.add_post(uuid,jsonb),public.delete_post(uuid),public.posts_by_token(text) to authenticated,service_role;grant execute on function public.posts_by_token(text) to anon;
