-- O backend precisa consultar participantes e vincular o administrador.
-- Não concede nenhuma permissão adicional a anon ou authenticated.
grant usage on schema public to service_role;
grant select on public.participants to service_role;
grant update (auth_user_id) on public.participants to service_role;
