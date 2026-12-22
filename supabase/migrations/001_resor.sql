-- Konton, resor, följare, versioner och chattgränser.
-- Regel: ingen skriver direkt i tabellerna. Allt går genom funktionerna nedan, som kontrollerar vem du är.
create table public.profiles(id uuid primary key references auth.users on delete cascade,name text not null default '' check(char_length(name)<=40),created_at timestamptz not null default now());
create table public.trips(id uuid primary key default gen_random_uuid(),owner_id uuid not null references public.profiles on delete cascade,data jsonb not null check(pg_column_size(data)<200000),
 rev int not null default 1,share_token text not null unique default replace(gen_random_uuid()::text,'-',''),shared boolean not null default false,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index on public.trips(owner_id);
create table public.members(trip_id uuid not null references public.trips on delete cascade,user_id uuid not null references public.profiles on delete cascade,role text not null default 'follower' check(role in('follower','editor')),created_at timestamptz not null default now(),primary key(trip_id,user_id));
create index on public.members(user_id);
create table public.trip_versions(id bigserial primary key,trip_id uuid not null references public.trips on delete cascade,data jsonb not null,note text not null default '',created_at timestamptz not null default now());
create index on public.trip_versions(trip_id,id desc);
create table public.chat_messages(id bigserial primary key,trip_id uuid not null references public.trips on delete cascade,user_id uuid references public.profiles on delete set null,role text not null check(role in('user','assistant')),body text not null check(char_length(body)<=4000),created_at timestamptz not null default now());
create index on public.chat_messages(trip_id,id desc);
create table public.chat_usage(user_id uuid not null references public.profiles on delete cascade,day date not null default current_date,messages int not null default 0,tokens_in bigint not null default 0,tokens_out bigint not null default 0,primary key(user_id,day));
create table public.wishes(id bigserial primary key,user_id uuid references public.profiles on delete set null,trip_id uuid references public.trips on delete set null,body text not null check(char_length(body)<=1000),created_at timestamptz not null default now());

create function public.on_new_user() returns trigger language plpgsql security definer set search_path='' as $$begin
 insert into public.profiles(id,name) values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'name',''),split_part(new.email,'@',1)),40)) on conflict do nothing;return new;end$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.on_new_user();

create function public.trip_role(t uuid) returns text language sql stable security definer set search_path='' as $$
 select case when x.owner_id=(select auth.uid()) then 'owner' else (select m.role from public.members m where m.trip_id=x.id and m.user_id=(select auth.uid())) end from public.trips x where x.id=t$$;
create function public.knows(p uuid) returns boolean language sql stable security definer set search_path='' as $$
 select p=(select auth.uid()) or exists(select 1 from public.trips t left join public.members m on m.trip_id=t.id where (t.owner_id=p and m.user_id=(select auth.uid())) or (m.user_id=p and t.owner_id=(select auth.uid())))$$;

alter table public.profiles enable row level security;alter table public.trips enable row level security;alter table public.members enable row level security;alter table public.trip_versions enable row level security;
alter table public.chat_messages enable row level security;alter table public.chat_usage enable row level security;alter table public.wishes enable row level security;
revoke all on public.profiles,public.trips,public.members,public.trip_versions,public.chat_messages,public.chat_usage,public.wishes from anon,authenticated;
grant select on public.profiles,public.members,public.chat_messages to authenticated;
grant select(id,owner_id,data,rev,shared,created_at,updated_at) on public.trips to authenticated;-- delningsnyckeln lämnas bara ut till ägaren, via share_trip
grant all on public.profiles,public.trips,public.members,public.trip_versions,public.chat_messages,public.chat_usage,public.wishes to service_role;
grant usage on all sequences in schema public to service_role;
create policy p1 on public.profiles for select to authenticated using(public.knows(id));
create policy t1 on public.trips for select to authenticated using(public.trip_role(id) is not null);
create policy m1 on public.members for select to authenticated using(user_id=(select auth.uid()) or public.trip_role(trip_id)='owner');
create policy c1 on public.chat_messages for select to authenticated using(public.trip_role(trip_id) in('owner','editor'));

create function public.set_name(n text) returns void language sql security definer set search_path='' as $$update public.profiles set name=left(trim(n),40) where id=(select auth.uid()) and trim(n)<>''$$;
create function public.create_trip(d jsonb) returns uuid language plpgsql security definer set search_path='' as $$declare i uuid;begin
 if (select auth.uid()) is null then raise exception 'Logga in först';end if;
 if (select count(*) from public.trips where owner_id=(select auth.uid()))>=30 then raise exception 'Du har redan 30 resor';end if;
 insert into public.trips(owner_id,data) values((select auth.uid()),d) returning id into i;return i;end$$;
-- sparar bara om ingen annan hunnit ändra (rev), och lägger den förra versionen i historiken
create function public.save_trip(t uuid,d jsonb,base int,note text default '') returns int language plpgsql security definer set search_path='' as $$declare x public.trips;begin
 if coalesce(public.trip_role(t),'')not in('owner','editor') then raise exception 'Du kan inte ändra den här resan';end if;
 select * into x from public.trips where id=t for update;if x.rev<>base then raise exception 'KONFLIKT';end if;
 insert into public.trip_versions(trip_id,data,note) values(t,x.data,left(note,200));
 delete from public.trip_versions where trip_id=t and id not in(select id from public.trip_versions where trip_id=t order by id desc limit 50);
 update public.trips set data=d,rev=rev+1,updated_at=now() where id=t;return base+1;end$$;
create function public.undo_trip(t uuid) returns jsonb language plpgsql security definer set search_path='' as $$declare v public.trip_versions;r int;begin
 if coalesce(public.trip_role(t),'')not in('owner','editor') then raise exception 'Du kan inte ändra den här resan';end if;
 perform 1 from public.trips where id=t for update;select * into v from public.trip_versions where trip_id=t order by id desc limit 1;if not found then raise exception 'Det finns inget att ångra';end if;
 update public.trips set data=v.data,rev=rev+1,updated_at=now() where id=t returning rev into r;delete from public.trip_versions where id=v.id;return jsonb_build_object('data',v.data,'rev',r);end$$;
create function public.delete_trip(t uuid) returns void language plpgsql security definer set search_path='' as $$begin if coalesce(public.trip_role(t),'')<>'owner' then raise exception 'Bara ägaren kan ta bort resan';end if;delete from public.trips where id=t;end$$;
-- delning: länk på/av. Av betyder ny nyckel, så att gamla länkar slutar fungera. Den som redan följer ligger kvar tills ägaren tar bort hen.
create function public.share_trip(t uuid,turn_on boolean) returns text language plpgsql security definer set search_path='' as $$declare k text;begin
 if coalesce(public.trip_role(t),'')<>'owner' then raise exception 'Bara ägaren kan dela resan';end if;
 update public.trips set shared=turn_on,share_token=case when turn_on then share_token else replace(gen_random_uuid()::text,'-','') end where id=t returning case when turn_on then share_token end into k;return k;end$$;
create function public.trip_by_token(k text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',t.id,'data',t.data,'rev',t.rev,'owner',p.name,'role',public.trip_role(t.id)) from public.trips t join public.profiles p on p.id=t.owner_id where t.shared and t.share_token=k$$;
create function public.follow_trip(k text) returns uuid language plpgsql security definer set search_path='' as $$declare x public.trips;begin
 if (select auth.uid()) is null then raise exception 'Logga in först';end if;select * into x from public.trips where shared and share_token=k;if not found then raise exception 'Länken fungerar inte längre';end if;
 if x.owner_id<>(select auth.uid()) then insert into public.members(trip_id,user_id) values(x.id,(select auth.uid())) on conflict do nothing;end if;return x.id;end$$;
create function public.unfollow_trip(t uuid) returns void language sql security definer set search_path='' as $$delete from public.members where trip_id=t and user_id=(select auth.uid())$$;
create function public.set_member(t uuid,u uuid,r text) returns void language plpgsql security definer set search_path='' as $$begin
 if coalesce(public.trip_role(t),'')<>'owner' then raise exception 'Bara ägaren kan ändra vem som är med';end if;
 if r='none' then delete from public.members where trip_id=t and user_id=u;else update public.members set role=r where trip_id=t and user_id=u;end if;end$$;
-- chattgräns: räknas innan modellen anropas. Körs bara av servern.
create function public.take_chat(u uuid,per_user int,total int) returns boolean language plpgsql security definer set search_path='' as $$declare n int;begin
 perform pg_advisory_xact_lock(4711);
 if (select coalesce(sum(messages),0) from public.chat_usage where day=current_date)>=total then return false;end if;
 insert into public.chat_usage(user_id,messages) values(u,1) on conflict(user_id,day) do update set messages=public.chat_usage.messages+1 where public.chat_usage.messages<per_user returning messages into n;return n is not null;end$$;
create function public.add_tokens(u uuid,i bigint,o bigint) returns void language sql security definer set search_path='' as $$update public.chat_usage set tokens_in=tokens_in+i,tokens_out=tokens_out+o where user_id=u and day=current_date$$;

revoke execute on all functions in schema public from public,anon,authenticated;
grant execute on function public.trip_role(uuid),public.knows(uuid),public.set_name(text),public.create_trip(jsonb),public.save_trip(uuid,jsonb,int,text),public.undo_trip(uuid),public.delete_trip(uuid),public.share_trip(uuid,boolean),public.trip_by_token(text),public.follow_trip(text),public.unfollow_trip(uuid),public.set_member(uuid,uuid,text) to authenticated;
grant execute on function public.trip_by_token(text) to anon;grant execute on all functions in schema public to service_role;
