-- V24 — Sécurité du portefeuille : refus des soldes négatifs envoyés par le téléphone.
-- À exécuter une fois dans Supabase → SQL Editor (après SQL-V12, SQL-V14 et SQL-V23).
-- Ne change rien d'autre : même fonction que SQL-V12, plus deux contrôles.

create or replace function public.wallet_commit(_state jsonb, _expected bigint, _applied uuid[] default '{}')
returns bigint language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cur bigint;
begin
  if uid is null then raise exception 'forbidden'; end if;
  if _state is null or jsonb_typeof(_state) <> 'object' then raise exception 'bad state'; end if;
  if pg_column_size(_state) > 300000 then raise exception 'state too large'; end if;
  -- V24 : aucun solde (réel ou bonus) ne peut être négatif.
  if coalesce((_state->>'balance')::numeric, 0) < 0 or coalesce((_state->>'bonus')::numeric, 0) < 0 then raise exception 'bad balance'; end if;
  insert into public.wallet_state (user_id) values (uid) on conflict (user_id) do nothing;
  select version into cur from public.wallet_state where user_id = uid for update;
  if cur <> _expected then raise exception 'conflict'; end if;
  update public.wallet_state set state = _state, version = cur + 1, updated_at = now() where user_id = uid;
  if coalesce(array_length(_applied, 1), 0) > 0 then
    update public.wallet_credits set applied = true where user_id = uid and id = any(_applied) and applied = false;
  end if;
  return cur + 1;
end $$;

revoke execute on function public.wallet_commit(jsonb, bigint, uuid[]) from public, anon;
grant execute on function public.wallet_commit(jsonb, bigint, uuid[]) to authenticated;
