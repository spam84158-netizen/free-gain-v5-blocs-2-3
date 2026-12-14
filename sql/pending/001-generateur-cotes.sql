-- 001 — Générateur de cotes Free Gain (football).
-- À exécuter UNE fois dans Supabase → SQL Editor → Run. Peut être relancé sans risque. Aucune donnée supprimée.
-- Prérequis déjà en place chez vous : wallet_state / wallet_credits (V12), place_bet (V27/V28), app_settings, is_admin(), log_action().

-- 1. Réglages par défaut (générateur désactivé tant que vous ne l'activez pas dans Admin → Cotes)
insert into public.app_settings (key, value)
values ('odds_engine', '{"enabled":false,"mode":"range","reference":1.5,"min":1.02,"max":3,"values":[1.02,1.03,1.05,1.1,1.2,1.5,2,3],"snap":false,"sensitivity":50,"protect":true,"version":0}'::jsonb)
on conflict (key) do nothing;

-- 2. Traçabilité des réglages : une ligne par enregistrement
create table if not exists public.odds_config_history (
  version integer primary key,
  config jsonb not null,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
grant select on public.odds_config_history to authenticated;
grant all on public.odds_config_history to service_role;
alter table public.odds_config_history enable row level security;
drop policy if exists "odds history admin read" on public.odds_config_history;
create policy "odds history admin read" on public.odds_config_history for select to authenticated
  using ((select public.is_admin((select auth.uid()))));

-- 3. Traçabilité des cotes calculées : une ligne par match et par version de réglages (bouton « Appliquer à tous les matchs »)
create table if not exists public.odds_generated (
  match_id text not null,
  config_version integer not null,
  match_name text not null,
  league text,
  source text not null,
  inputs jsonb not null default '{}'::jsonb,
  odds jsonb not null,
  generated_by uuid,
  generated_at timestamptz not null default now(),
  primary key (match_id, config_version)
);
create index if not exists odds_generated_at_idx on public.odds_generated (generated_at desc);
grant select, insert, update on public.odds_generated to authenticated;
grant all on public.odds_generated to service_role;
alter table public.odds_generated enable row level security;
drop policy if exists "odds generated admin all" on public.odds_generated;
create policy "odds generated admin all" on public.odds_generated for all to authenticated
  using ((select public.is_admin((select auth.uid()))))
  with check ((select public.is_admin((select auth.uid()))));

-- 4. Admin : enregistrer les réglages (contrôle des limites, numéro de version, historique)
create or replace function public.admin_set_odds_engine(_value jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare lo numeric := (_value->>'min')::numeric; hi numeric := (_value->>'max')::numeric; v integer; val jsonb;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if lo is null or hi is null or lo < 1.01 or hi < lo or hi > 1000 then raise exception 'invalid limits'; end if;
  select coalesce(max(version), 0) + 1 into v from public.odds_config_history;
  val := _value || jsonb_build_object('version', v, 'updated_at', now());
  insert into public.app_settings (key, value) values ('odds_engine', val)
    on conflict (key) do update set value = excluded.value, updated_at = now();
  insert into public.odds_config_history (version, config, changed_by) values (v, val, auth.uid());
  perform public.log_action('odds.engine_saved', jsonb_build_object('version', v, 'enabled', val->'enabled', 'min', lo, 'max', hi));
  return v;
end $$;
revoke execute on function public.admin_set_odds_engine(jsonb) from public, anon;
grant execute on function public.admin_set_odds_engine(jsonb) to authenticated;

-- 5. Placer un pari : même fonctionnement que V28, mais les limites viennent des réglages du générateur quand il est actif.
--    Aucune cote hors [min, max] ne peut être enregistrée, quel que soit le chemin utilisé.
create or replace function public.place_bet(_id text, _kind text, _selections jsonb, _stake integer, _odd numeric)
returns bigint language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); w public.wallet_state; bal bigint; calc numeric := 1; s jsonb; o numeric;
  cfg jsonb; lo numeric := 1.02; hi numeric := 9;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if _stake is null or _stake < 100 then raise exception 'min stake'; end if;
  if _kind not in ('single','combi') or jsonb_typeof(_selections) <> 'array' or jsonb_array_length(_selections) = 0 then raise exception 'bad coupon'; end if;
  if not exists (select 1 from public.wallet_credits c where c.user_id = uid and c.kind in ('deposit','admin') and c.amount > 0)
     and not public.is_admin(uid) then
    raise exception 'no deposit';
  end if;
  select value into cfg from public.app_settings where key = 'odds_engine';
  if coalesce((cfg->>'enabled')::boolean, false) then
    lo := coalesce((cfg->>'min')::numeric, lo); hi := coalesce((cfg->>'max')::numeric, hi);
  end if;
  for s in select * from jsonb_array_elements(_selections) loop
    o := (s->>'odd')::numeric;
    if o is null or o < lo or o > hi then raise exception 'bad odd'; end if;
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

notify pgrst, 'reload schema';
