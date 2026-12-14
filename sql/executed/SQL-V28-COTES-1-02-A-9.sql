-- V28 — Toutes les cotes d'une sélection doivent être comprises entre 1,02 et 9 (contrôle côté serveur).
-- À exécuter UNE fois dans Supabase → SQL Editor → Run. Peut être relancé sans risque.
-- Remplace place_bet() de V27 : même fonctionnement, plus le contrôle des cotes. Aucune donnée supprimée.

create or replace function public.place_bet(_id text, _kind text, _selections jsonb, _stake integer, _odd numeric)
returns bigint language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); w public.wallet_state; bal bigint; calc numeric := 1; s jsonb; o numeric;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if _stake is null or _stake < 100 then raise exception 'min stake'; end if;
  if _kind not in ('single','combi') or jsonb_typeof(_selections) <> 'array' or jsonb_array_length(_selections) = 0 then raise exception 'bad coupon'; end if;
  if not exists (select 1 from public.wallet_credits c where c.user_id = uid and c.kind in ('deposit','admin') and c.amount > 0)
     and not public.is_admin(uid) then
    raise exception 'no deposit';
  end if;
  for s in select * from jsonb_array_elements(_selections) loop
    o := (s->>'odd')::numeric;
    if o is null or o < 1.02 or o > 9 then raise exception 'bad odd'; end if;
    calc := calc * o;
  end loop;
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
