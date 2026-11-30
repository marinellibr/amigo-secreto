create extension if not exists pgcrypto with schema extensions;
create table public.participants (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 80),
 normalized_name text generated always as (lower(trim(name))) stored unique,
 auth_user_id uuid unique references auth.users(id) on delete set null,
 is_admin boolean not null default false, is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(not is_admin or is_active)
);
create unique index only_one_admin on public.participants(is_admin) where is_admin;
create table public.draws(id uuid primary key default gen_random_uuid(), version bigint generated always as identity unique,
 status text not null check(status in ('active','invalidated')), created_by uuid not null references public.participants,
 created_at timestamptz not null default now(), invalidated_at timestamptz);
create unique index one_active_draw on public.draws(status) where status='active';
create table public.draw_assignments(id uuid primary key default gen_random_uuid(), draw_id uuid not null references public.draws,
 giver_participant_id uuid not null references public.participants, recipient_participant_id uuid not null references public.participants,
 revealed_at timestamptz, created_at timestamptz not null default now(),
 unique(draw_id,giver_participant_id),unique(draw_id,recipient_participant_id),check(giver_participant_id<>recipient_participant_id));
create table public.gift_items(id uuid primary key default gen_random_uuid(),participant_id uuid not null references public.participants,
 description text not null check(length(trim(description)) between 1 and 200),url text check(url is null or (length(url)<=2048 and url ~ '^https?://[^[:space:]]+$')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index gift_owner on public.gift_items(participant_id);
alter table public.participants enable row level security;
alter table public.draws enable row level security;
alter table public.draw_assignments enable row level security;
alter table public.gift_items enable row level security;
create function public.my_participant() returns uuid language sql stable security definer set search_path=public as $$
 select id from participants where auth_user_id=auth.uid() and is_active
$$;
create function public.am_admin() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from participants where id=my_participant() and is_admin)
$$;
create policy members_read on public.participants for select to authenticated using(id=my_participant());
create policy draws_read on public.draws for select to authenticated using(my_participant() is not null);
create policy gifts_read on public.gift_items for select to authenticated using(my_participant() is not null);
create policy gifts_insert on public.gift_items for insert to authenticated with check(participant_id=my_participant());
create policy gifts_update on public.gift_items for update to authenticated using(participant_id=my_participant()) with check(participant_id=my_participant());
create policy gifts_delete on public.gift_items for delete to authenticated using(participant_id=my_participant());
-- Assignments intentionally have no SELECT policy: only the reveal RPC exposes a single recipient.
revoke all on public.participants,public.draws,public.draw_assignments from anon,authenticated;
grant select on public.participants,public.draws to authenticated;
grant select,insert,update,delete on public.gift_items to authenticated;
revoke all on public.gift_items from anon;
create function public.touch_updated() returns trigger language plpgsql set search_path=public as $$ begin new.updated_at=now();return new;end $$;
create trigger gifts_touch before update on public.gift_items for each row execute function public.touch_updated();
create trigger participants_touch before update on public.participants for each row execute function public.touch_updated();
create function public.login_participants() returns table(id uuid,name text,registered boolean) language sql stable security definer set search_path=public as $$
 select id,name,auth_user_id is not null from participants where is_active order by name
$$;
create function public.list_members() returns table(id uuid,name text,is_active boolean) language sql stable security definer set search_path=public as $$
 select id,name,is_active from participants where is_active and my_participant() is not null order by name
$$;
create function public.save_participant(p_id uuid,p_name text,p_active boolean default true) returns void language plpgsql security definer set search_path=public as $$
declare old_active boolean; admin_flag boolean;
begin
 perform pg_advisory_xact_lock(81732);
 if not am_admin() then raise exception 'Acesso administrativo negado';end if;
 if p_id is null then insert into participants(name) values(trim(p_name));
 else
 select is_active,is_admin into old_active,admin_flag from participants where id=p_id for update;
 if not found then raise exception 'Participante não encontrado';end if;
 if admin_flag and not p_active then raise exception 'Administrador protegido';end if;
 update participants set name=trim(p_name),is_active=p_active where id=p_id;
 if old_active=p_active then return;end if;
 end if;
 update draws set status='invalidated',invalidated_at=now() where status='active';
end $$;
create function public.perform_draw(p_confirmation text default '',p_second boolean default false) returns void language plpgsql security definer set search_path=public,extensions as $$
declare ids uuid[]; did uuid; n int; seen int;
begin
 perform pg_advisory_xact_lock(81732);
 if not am_admin() then raise exception 'Acesso administrativo negado';end if;
 select count(*) into seen from draw_assignments a join draws d on d.id=a.draw_id where d.status='active' and a.revealed_at is not null;
 if seen>0 and (p_confirmation<>'REFAZER SORTEIO' or not p_second) then raise exception 'Confirmação obrigatória';end if;
 select array_agg(id order by encode(gen_random_bytes(32),'hex')) into ids from participants where is_active;
 n=coalesce(array_length(ids,1),0);
 if n<2 then raise exception 'Participantes insuficientes';end if;
 update draws set status='invalidated',invalidated_at=now() where status='active';
 insert into draws(status,created_by) values('active',my_participant()) returning id into did;
 for i in 1..n loop insert into draw_assignments(draw_id,giver_participant_id,recipient_participant_id) values(did,ids[i],ids[(i%n)+1]);end loop;
end $$;
create function public.my_result(p_reveal boolean default false) returns table(name text,participant_id uuid) language plpgsql security definer set search_path=public as $$
declare me uuid;
begin
 perform pg_advisory_xact_lock(81732);
 me=my_participant(); if me is null then raise exception 'Sessão expirada';end if;
 if p_reveal then update draw_assignments a set revealed_at=coalesce(a.revealed_at,now()) from draws d where a.draw_id=d.id and d.status='active' and a.giver_participant_id=me;end if;
 return query select p.name,p.id from draw_assignments a join draws d on d.id=a.draw_id join participants p on p.id=a.recipient_participant_id where d.status='active' and a.giver_participant_id=me and a.revealed_at is not null;
end $$;
create function public.admin_summary() returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if not am_admin() then raise exception 'Acesso administrativo negado';end if;
 return (select jsonb_build_object('participants',coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'is_active',p.is_active,'is_admin',p.is_admin,'registered',p.auth_user_id is not null,'revealed',exists(select 1 from draw_assignments a join draws d on a.draw_id=d.id where d.status='active' and a.giver_participant_id=p.id and a.revealed_at is not null),'gifts',(select count(*) from gift_items g where g.participant_id=p.id)) order by p.name),'[]'::jsonb)) from participants p);
end $$;
-- Provisioning is service-role only; the browser cannot claim participants or promote admins.
create function public.claim_participant(p_id uuid,p_user uuid) returns boolean language plpgsql security definer set search_path=public as $$
begin update participants set auth_user_id=p_user where id=p_id and auth_user_id is null and is_active and not is_admin;return found;end $$;
create function public.seed_participants() returns void language plpgsql security definer set search_path=public as $$
begin
 insert into participants(name,is_admin) values ('Luiz',true),('Sabrina',false),('Maria Eduarda',false),('Evelise',false),('Junior',false),('Sueli',false),('Marco',false),('Juliana',false),('Antônio Carlos',false),('Bernardo',false),('Lorenzo',false) on conflict(normalized_name) do nothing;
end $$;
revoke execute on all functions in schema public from public,anon,authenticated;
grant execute on function public.login_participants() to anon,authenticated;
grant execute on function public.my_participant(),public.am_admin(),public.list_members(),public.my_result(boolean),public.save_participant(uuid,text,boolean),public.perform_draw(text,boolean),public.admin_summary() to authenticated;
grant execute on function public.claim_participant(uuid,uuid),public.seed_participants() to service_role;
select public.seed_participants();
