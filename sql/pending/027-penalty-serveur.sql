-- 027 — Penalty joué par le serveur + verrou contre l'argent inventé par le téléphone.
-- À exécuter dans Supabase → SQL Editor AVANT de déployer la v112. Peut être relancé sans risque, ne supprime rien.
-- Prérequis : wallet_state, wallet_credits, deposits, app_settings, is_admin() (déjà chez vous).
-- Le crédit par l'administrateur (admin_credit) n'est pas modifié.

-- 1. Séries de penalty : la série en cours vit sur le serveur, le téléphone ne peut que la lire.
create table if not exists public.penalty_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  stake integer not null,
  mult numeric not null default 1,
  goals integer not null default 0,
  status text not null default 'open' check (status in ('open','lost','cashed')),
  payout bigint not null default 0,
  events jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create unique index if not exists penalty_runs_one_open on public.penalty_runs (user_id, slug) where status = 'open';
alter table public.penalty_runs enable row level security;
revoke all on public.penalty_runs from anon, authenticated;
grant select on public.penalty_runs to authenticated;
grant all on public.penalty_runs to service_role;
drop policy if exists "penalty_runs select own or admin" on public.penalty_runs;
create policy "penalty_runs select own or admin" on public.penalty_runs for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_admin((select auth.uid()))));

-- Ajoute une ligne à l'historique du joueur (200 dernières gardées).
create or replace function public.fg_add_tx(_state jsonb, _kind text, _label text, _amount bigint)
returns jsonb language sql volatile set search_path = public as $$
  select jsonb_set(_state, '{txs}', (
    select coalesce(jsonb_agg(e order by n), '[]'::jsonb) from jsonb_array_elements(
      jsonb_build_array(jsonb_build_object('id', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
        'kind', _kind, 'label', _label, 'amount', _amount, 'at', (extract(epoch from clock_timestamp()) * 1000)::bigint))
      || coalesce(_state->'txs', '[]'::jsonb)) with ordinality t(e, n) where n <= 200), true)
$$;
revoke execute on function public.fg_add_tx(jsonb, text, text, bigint) from public, anon, authenticated;

-- 2. Un tir. Sans série ouverte : la mise est prélevée. Le résultat est tiré au sort ICI.
create or replace function public.penalty_shot(_slug text, _stake integer, _shot text, _aim integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); w public.wallet_state; r public.penalty_runs; st jsonb; games jsonb;
  bal bigint; bon bigint; from_bonus bigint := 0; free boolean := false; recharged boolean;
  save_p float8; miss_p float8; base float8; x float8; outcome text; m float8; lbl text;
begin
  if uid is null then raise exception 'forbidden'; end if;
  if to_regprocedure('public.assert_build_ok()') is not null then perform public.assert_build_ok(); end if;
  if _slug is null or _slug not in ('penalty','coupe-d-afrique-penalty','penalty-derby','penalty-stars') then raise exception 'bad game'; end if;
  if _shot is null or _shot not in ('place','power','lob') or _aim is null or _aim not between 0 and 5 then raise exception 'bad shot'; end if;
  lbl := 'Penalty Shoot';

  select * into w from public.wallet_state where user_id = uid for update;
  if not found then raise exception 'insufficient balance'; end if;
  st := w.state;
  select value into games from public.app_settings where key = 'games';
  select * into r from public.penalty_runs where user_id = uid and slug = _slug and status = 'open' for update;

  if not found then
    if coalesce(games->_slug->>'enabled', 'true') = 'false' then raise exception 'game disabled'; end if;
    if _stake is null or _stake < 100 or _stake > 5000000 then raise exception 'bad stake'; end if;
    bal := coalesce((st->>'balance')::numeric, 0)::bigint;
    bon := coalesce((st->>'bonus')::numeric, 0)::bigint;
    recharged := coalesce((st->>'hasDeposit')::boolean, false) or coalesce((st->>'deposited')::numeric, 0) > 0;
    free := _stake <= 500 and recharged and coalesce((st->>'freeRounds')::numeric, 0) > 0 and coalesce((st->>'battery')::numeric, 0) > 0;
    if free then
      st := jsonb_set(st, '{freeRounds}', to_jsonb((st->>'freeRounds')::numeric::int - 1), true);
      st := public.fg_add_tx(st, 'bonus', lbl || ' (tour offert)', 0);
    else
      if coalesce(games->_slug->>'bonus', 'false') = 'true' then from_bonus := least(bon, _stake); end if;
      if bal < _stake - from_bonus then raise exception 'insufficient balance'; end if;
      st := jsonb_set(st, '{balance}', to_jsonb(bal - (_stake - from_bonus)), true);
      st := jsonb_set(st, '{bonus}', to_jsonb(bon - from_bonus), true);
      st := jsonb_set(st, '{wagered}', to_jsonb(coalesce((st->>'wagered')::numeric, 0) + _stake), true);
      st := jsonb_set(st, '{gameNet}', coalesce(st->'gameNet', '{}'::jsonb) || jsonb_build_object(_slug, coalesce((st->'gameNet'->>_slug)::numeric, 0) - _stake), true);
      st := public.fg_add_tx(st, 'game', lbl, -_stake);
    end if;
    st := jsonb_set(st, '{battery}', to_jsonb(greatest(0, least(100, coalesce((st->>'battery')::numeric, 0)) - 3)), true);
    insert into public.penalty_runs (user_id, slug, stake) values (uid, _slug, _stake) returning * into r;
  end if;

  -- Mêmes probabilités et mêmes multiplicateurs qu'avant.
  base := case games->'penalty'->>'difficulty' when 'easy' then 0.2 when 'hard' then 0.36 else 0.28 end;
  save_p := case _shot when 'place' then base when 'power' then base * 0.8 else base * 0.6 end;
  miss_p := case _shot when 'place' then 0 when 'power' then 0.08 else 0.18 end;
  x := (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 7))::bit(28)::int)::float8 / 268435456;
  outcome := case when x < miss_p then 'miss' when x < miss_p + save_p then 'save' else 'goal' end;
  m := floor((0.96::float8 / (1 - save_p - miss_p)) * 100) / 100;

  r.events := r.events || jsonb_build_array(jsonb_build_object('t', (extract(epoch from clock_timestamp() - r.created_at) * 1000)::bigint, 'e', _shot || ':' || _aim || ':' || outcome));
  if outcome = 'goal' then
    r.goals := r.goals + 1;
    r.mult := (floor(r.mult::float8 * m * 100) / 100)::numeric;
  else
    r.status := 'lost'; r.ended_at := now();
  end if;
  update public.penalty_runs set goals = r.goals, mult = r.mult, status = r.status, events = r.events, ended_at = r.ended_at where id = r.id;

  perform set_config('fg.server', '1', true);
  update public.wallet_state set state = st, version = w.version + 1, updated_at = now() where user_id = uid;
  perform set_config('fg.server', '', true);

  if r.status = 'lost' and to_regclass('public.game_rounds') is not null then
    insert into public.game_rounds (user_id, game, started_at, stakes, multiplier, result, payout, events)
      values (uid, lbl, r.created_at, array[r.stake], r.mult, 'loss', 0, r.events);
  end if;
  return jsonb_build_object('outcome', outcome, 'state', st, 'version', w.version + 1,
    'run', jsonb_build_object('id', r.id, 'stake', r.stake, 'mult', r.mult, 'goals', r.goals, 'status', r.status));
end $$;

-- 3. Encaisser la série : une seule fois, au montant calculé par le serveur.
create or replace function public.penalty_cashout(_run uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); w public.wallet_state; r public.penalty_runs; st jsonb; win bigint;
begin
  if uid is null then raise exception 'forbidden'; end if;
  if to_regprocedure('public.assert_build_ok()') is not null then perform public.assert_build_ok(); end if;
  select * into w from public.wallet_state where user_id = uid for update;
  select * into r from public.penalty_runs where id = _run and user_id = uid and status = 'open' and goals > 0 for update;
  if not found then raise exception 'nothing to cash'; end if;
  win := floor(r.stake * r.mult)::bigint;
  st := jsonb_set(w.state, '{balance}', to_jsonb(coalesce((w.state->>'balance')::numeric, 0)::bigint + win), true);
  st := jsonb_set(st, '{gameNet}', coalesce(st->'gameNet', '{}'::jsonb) || jsonb_build_object(r.slug, coalesce((st->'gameNet'->>r.slug)::numeric, 0) + win), true);
  st := public.fg_add_tx(st, 'win', 'Penalty Shoot', win);
  update public.penalty_runs set status = 'cashed', payout = win, ended_at = now() where id = r.id;
  perform set_config('fg.server', '1', true);
  update public.wallet_state set state = st, version = w.version + 1, updated_at = now() where user_id = uid;
  perform set_config('fg.server', '', true);
  if to_regclass('public.game_rounds') is not null then
    insert into public.game_rounds (user_id, game, started_at, stakes, multiplier, result, payout, events)
      values (uid, 'Penalty Shoot', r.created_at, array[r.stake], r.mult, 'win', win, r.events);
  end if;
  return jsonb_build_object('state', st, 'version', w.version + 1, 'payout', win);
end $$;

revoke execute on function public.penalty_shot(text, integer, text, integer), public.penalty_cashout(uuid) from public, anon;
grant execute on function public.penalty_shot(text, integer, text, integer), public.penalty_cashout(uuid) to authenticated;

-- 4. Verrou : un compte qui n'a jamais reçu d'argent (dépôt validé ou crédit) ne peut pas en faire apparaître.
--    Les crédits de l'administrateur passent par wallet_credits : ils sont donc toujours acceptés.
create or replace function public.fg_wallet_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare before_total numeric; after_total numeric; pending numeric;
begin
  if coalesce(current_setting('fg.server', true), '') = '1' then return new; end if;
  if auth.uid() is null or auth.uid() <> new.user_id or public.is_admin(auth.uid()) then return new; end if;
  before_total := coalesce((old.state->>'balance')::numeric, 0) + coalesce((old.state->>'bonus')::numeric, 0);
  after_total := coalesce((new.state->>'balance')::numeric, 0) + coalesce((new.state->>'bonus')::numeric, 0);
  if after_total <= before_total then return new; end if;
  if exists (select 1 from public.wallet_credits c where c.user_id = new.user_id and c.applied and c.amount > 0)
     or exists (select 1 from public.deposits d where d.user_id = new.user_id and d.status = 'approved') then
    return new;
  end if;
  select coalesce(sum(amount), 0) into pending from public.wallet_credits c where c.user_id = new.user_id and not c.applied and c.amount > 0;
  if after_total > before_total + pending then raise exception 'unexplained balance'; end if;
  return new;
end $$;
drop trigger if exists fg_wallet_guard on public.wallet_state;
create trigger fg_wallet_guard before update on public.wallet_state for each row execute function public.fg_wallet_guard();

notify pgrst, 'reload schema';
