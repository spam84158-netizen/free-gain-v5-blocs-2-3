-- v12 — Solde enregistré sur le serveur + dépôts séparés (compte / batterie / investissement).
-- À exécuter UNE fois dans Supabase → SQL Editor (après toutes les migrations précédentes).
-- Peut être relancé sans risque.

-- ============================================================================
-- 1. SOLDE SUR LE SERVEUR
--    Avant : le solde vivait seulement dans le téléphone (localStorage) et pouvait disparaître ou
--    réapparaître quand la session changeait. Maintenant : une ligne par joueur côté serveur,
--    le téléphone n'est qu'une copie de secours.
-- ============================================================================
create table if not exists public.wallet_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.wallet_state enable row level security;
revoke all on public.wallet_state from anon, authenticated;
grant select on public.wallet_state to authenticated;
grant all on public.wallet_state to service_role;
drop policy if exists "wallet_state select own or admin" on public.wallet_state;
create policy "wallet_state select own or admin" on public.wallet_state for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_admin((select auth.uid()))));

-- Charge le solde du joueur + les crédits en attente (dépôts validés, etc.). Ne modifie rien.
create or replace function public.wallet_load()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); w public.wallet_state; creds jsonb;
begin
  if uid is null then raise exception 'forbidden'; end if;
  insert into public.wallet_state (user_id) values (uid) on conflict (user_id) do nothing;
  select * into w from public.wallet_state where user_id = uid;
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'amount', c.amount, 'label', c.label, 'kind', c.kind) order by c.created_at), '[]'::jsonb)
    into creds from public.wallet_credits c where c.user_id = uid and c.applied = false;
  return jsonb_build_object('state', w.state, 'version', w.version, 'credits', creds);
end $$;

-- Liste seulement les crédits en attente (sans les marquer).
create or replace function public.wallet_pending_credits()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'amount', c.amount, 'label', c.label, 'kind', c.kind) order by c.created_at)
    from public.wallet_credits c where c.user_id = uid and c.applied = false), '[]'::jsonb);
end $$;

-- Enregistre le solde ET marque les crédits comme reçus dans la même opération :
-- un crédit ne peut donc ni se perdre ni être compté deux fois.
create or replace function public.wallet_commit(_state jsonb, _expected bigint, _applied uuid[] default '{}')
returns bigint language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cur bigint;
begin
  if uid is null then raise exception 'forbidden'; end if;
  if _state is null or jsonb_typeof(_state) <> 'object' then raise exception 'bad state'; end if;
  if pg_column_size(_state) > 300000 then raise exception 'state too large'; end if;
  insert into public.wallet_state (user_id) values (uid) on conflict (user_id) do nothing;
  select version into cur from public.wallet_state where user_id = uid for update;
  if cur <> _expected then raise exception 'conflict'; end if;
  update public.wallet_state set state = _state, version = cur + 1, updated_at = now() where user_id = uid;
  if coalesce(array_length(_applied, 1), 0) > 0 then
    update public.wallet_credits set applied = true where user_id = uid and id = any(_applied) and applied = false;
  end if;
  return cur + 1;
end $$;

revoke execute on function public.wallet_load(), public.wallet_pending_credits(), public.wallet_commit(jsonb, bigint, uuid[]) from public, anon;
grant execute on function public.wallet_load(), public.wallet_pending_credits(), public.wallet_commit(jsonb, bigint, uuid[]) to authenticated;

-- ============================================================================
-- 2. DÉPÔTS SÉPARÉS : compte de jeu / batterie / investissement
-- ============================================================================
alter table public.deposits add column if not exists purpose text not null default 'wallet';
alter table public.deposits add column if not exists duration_days integer not null default 90;
alter table public.deposits drop constraint if exists deposits_purpose_check;
alter table public.deposits add constraint deposits_purpose_check check (purpose in ('wallet', 'battery', 'invest'));
alter table public.deposits drop constraint if exists deposits_duration_check;
alter table public.deposits add constraint deposits_duration_check check (duration_days in (30, 90, 180));

-- Validation d'une demande par l'administrateur (même logique qu'avant, plus la destination du dépôt).
--  wallet  -> crédit du solde de jeu            (comme avant)
--  battery -> recharge de la batterie seulement (jauge à 100 %, tours offerts, tours de roue)
--  invest  -> ouverture directe d'un investissement du montant net
create or replace function public.admin_review(_table text, _id uuid, _approve boolean)
returns void language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _table = 'kyc' then
    update public.kyc_requests set status = case when _approve then 'approved' else 'rejected' end, reviewed_at = now()
    where id = _id and status = 'pending';
  elsif _table = 'deposit' then
    update public.deposits set status = case when _approve then 'approved' else 'rejected' end, reviewed_at = now()
    where id = _id and status = 'pending' returning * into r;
    if found and _approve then
      if r.purpose = 'invest' and r.net >= 500 then
        insert into public.investments (user_id, amount, duration_days) values (r.user_id, least(r.net, 500000), r.duration_days);
        if r.net > 500000 then
          insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by)
            values (r.user_id, r.net - 500000, 'Dépôt ' || r.method, 'deposit', r.id, auth.uid());
        end if;
      elsif r.purpose = 'battery' then
        insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by)
          values (r.user_id, r.net, 'Recharge batterie ' || r.method, 'battery', r.id, auth.uid());
      else
        insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by)
          values (r.user_id, r.net, 'Dépôt ' || r.method, 'deposit', r.id, auth.uid());
        if r.amount >= 2000 and exists (select 1 from public.profiles where id = r.user_id and not welcome_bonus) then
          update public.profiles set welcome_bonus = true where id = r.user_id;
          insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by)
            values (r.user_id, 5000, 'Bonus 1er dépôt', 'welcome', r.id, auth.uid());
        end if;
      end if;
    end if;
  elsif _table = 'withdrawal' then
    if _approve and exists (
      select 1 from public.withdrawals w
      where w.id = _id and w.status in ('pending','reviewing') and w.extra_verification
        and not exists (select 1 from public.kyc_requests k where k.user_id = w.user_id and k.status = 'approved')
    ) then
      raise exception 'approved identity required';
    end if;
    update public.withdrawals set status = case when _approve then 'approved' else 'rejected' end, reviewed_at = now()
    where id = _id and status in ('pending','reviewing') returning * into r;
    if found and not _approve then
      if r.source = 'investment' then
        update public.investments set withdrawn = greatest(0, withdrawn - r.amount) where id = r.investment_id;
      else
        insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by)
          values (r.user_id, r.amount, 'Retrait refusé (remboursement)', 'refund', r.id, auth.uid());
      end if;
    end if;
  else raise exception 'bad table'; end if;
  if not found then raise exception 'already reviewed'; end if;
  perform public.log_action(_table || case when _approve then '.approve' else '.reject' end, jsonb_build_object('id', _id));
end $$;

-- Un crédit fait à la main par l'administrateur apparaît chez le joueur comme un simple « Dépôt »
-- (la trace réelle reste dans le journal administrateur).
create or replace function public.admin_credit(_user uuid, _amount integer, _label text)
returns void language plpgsql security definer set search_path = public
as $$
declare target text; actor text;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _amount = 0 or abs(_amount) > 5000000 then raise exception 'amount'; end if;
  select email into target from public.profiles where id = _user;
  if target is null and not exists (select 1 from public.profiles where id = _user) then raise exception 'unknown user'; end if;
  select email into actor from auth.users where id = auth.uid();
  insert into public.wallet_credits (user_id, amount, label, kind, created_by)
    values (_user, _amount, coalesce(nullif(_label, ''), 'Dépôt'), 'admin', auth.uid());
  perform public.log_action('user.credit', jsonb_build_object('user', _user, 'email', target, 'amount', _amount, 'label', _label, 'admin_email', actor));
end $$;
revoke execute on function public.admin_credit(uuid, integer, text) from public, anon;
grant execute on function public.admin_credit(uuid, integer, text) to authenticated;
