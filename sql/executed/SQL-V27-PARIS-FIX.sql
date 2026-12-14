-- V27 — Correctif « Pari refusé : Could not find the function public.place_bet ».
-- À exécuter UNE fois dans Supabase → SQL Editor → Run. Peut être relancé sans risque.
-- Recrée la fonction qui valide un pari (elle manquait dans ta base). Aucune donnée supprimée.
-- Prérequis : SQL-V12 (portefeuille) déjà exécuté. Si une erreur parle de « wallet_state », exécute d'abord SQL-V12.

-- 1. Statut « refused » autorisé sur les coupons
alter table public.bets drop constraint if exists bets_status_check;
alter table public.bets add constraint bets_status_check
  check (status in ('open','won','lost','cashout','refunded','refused'));

-- 2. Le joueur ne crée plus un coupon directement : tout passe par place_bet()
drop policy if exists "bets insert own open" on public.bets;
revoke insert on public.bets from authenticated;

-- 3. Placer un pari (dépôt validé obligatoire, mise débitée côté serveur)
create or replace function public.place_bet(_id text, _kind text, _selections jsonb, _stake integer, _odd numeric)
returns bigint language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); w public.wallet_state; bal bigint; calc numeric := 1; s jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if _stake is null or _stake < 100 then raise exception 'min stake'; end if;
  if _kind not in ('single','combi') or jsonb_typeof(_selections) <> 'array' or jsonb_array_length(_selections) = 0 then raise exception 'bad coupon'; end if;
  if not exists (select 1 from public.wallet_credits c where c.user_id = uid and c.kind in ('deposit','admin') and c.amount > 0)
     and not public.is_admin(uid) then
    raise exception 'no deposit';
  end if;
  for s in select * from jsonb_array_elements(_selections) loop calc := calc * greatest(1, (s->>'odd')::numeric); end loop;
  select * into w from public.wallet_state where user_id = uid for update;
  if not found then raise exception 'insufficient balance'; end if;
  bal := coalesce((w.state->>'balance')::numeric, 0)::bigint;
  if bal < _stake then raise exception 'insufficient balance'; end if;
  update public.wallet_state
    set state = jsonb_set(state, '{balance}', to_jsonb(bal - _stake)), version = version + 1, updated_at = now()
    where user_id = uid;
  insert into public.bets (id, user_id, kind, selections, stake, odd)
    values (_id, uid, _kind, _selections, _stake, round(calc, 2));
  return w.version + 1;
end $$;
revoke execute on function public.place_bet(text, text, jsonb, integer, numeric) from public, anon;
grant execute on function public.place_bet(text, text, jsonb, integer, numeric) to authenticated;

-- 4. Code coupon partageable
create or replace function public.get_coupon(_id text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'kind', kind, 'selections', selections)
  from public.bets where upper(id) = upper(trim(_id)) and auth.uid() is not null;
$$;
revoke execute on function public.get_coupon(text) from public, anon;
grant execute on function public.get_coupon(text) to authenticated;

-- 5. Rafraîchit le cache de l'API pour que la fonction soit vue tout de suite
notify pgrst, 'reload schema';
