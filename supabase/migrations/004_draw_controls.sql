alter table public.draws add column if not exists cancelled_at timestamptz;

-- Mantém a assinatura anterior para compatibilidade, sem exigir frase digitada.
create or replace function public.perform_draw(p_confirmation text default '',p_second boolean default false)
returns void language plpgsql security definer set search_path=public,extensions as $$
declare ids uuid[]; did uuid; n int;
begin
  perform pg_advisory_xact_lock(81732);
  if not am_admin() then raise exception 'Acesso administrativo negado'; end if;
  if not p_second then raise exception 'Confirme a operação'; end if;
  select array_agg(id order by encode(gen_random_bytes(32),'hex')) into ids from participants where is_active;
  n=coalesce(array_length(ids,1),0);
  if n<2 then raise exception 'Participantes insuficientes'; end if;
  update draws set status='invalidated',invalidated_at=now() where status='active';
  insert into draws(status,created_by) values('active',my_participant()) returning id into did;
  for i in 1..n loop
    insert into draw_assignments(draw_id,giver_participant_id,recipient_participant_id)
    values(did,ids[i],ids[(i%n)+1]);
  end loop;
end $$;

create or replace function public.cancel_draw(p_confirmed boolean default false)
returns void language plpgsql security definer set search_path=public as $$
begin
  perform pg_advisory_xact_lock(81732);
  if not am_admin() then raise exception 'Acesso administrativo negado'; end if;
  if not p_confirmed then raise exception 'Confirme a operação'; end if;
  update draws set status='invalidated',invalidated_at=now(),cancelled_at=now() where status='active';
  if not found then raise exception 'Nenhum sorteio ativo para cancelar'; end if;
end $$;

revoke execute on function public.cancel_draw(boolean) from public,anon;
grant execute on function public.perform_draw(text,boolean),public.cancel_draw(boolean) to authenticated;
