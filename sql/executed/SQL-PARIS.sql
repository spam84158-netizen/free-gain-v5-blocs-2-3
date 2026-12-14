-- 0011 — Paris enregistrés sur le serveur (vue admin, paiement en avance, remboursement de mise perdue)
-- et retrait d'investissement libre (tout montant disponible, plus de minimum de 5 000 F).

create table if not exists public.bets (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('single','combi')),
  selections jsonb not null,
  stake integer not null check (stake >= 100),
  odd numeric(10,2) not null check (odd >= 1),
  status text not null default 'open' check (status in ('open','won','lost','cashout','refunded')),
  payout integer not null default 0,
  settled_by text check (settled_by in ('player','admin')),
  credited boolean not null default true,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index if not exists bets_user_idx on public.bets (user_id, created_at desc);

grant select, insert, update on public.bets to authenticated;
grant all on public.bets to service_role;
alter table public.bets enable row level security;

drop policy if exists "bets select own or admin" on public.bets;
create policy "bets select own or admin" on public.bets for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_admin((select auth.uid()))));
drop policy if exists "bets insert own open" on public.bets;
create policy "bets insert own open" on public.bets for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'open' and payout = 0 and credited);
drop policy if exists "bets cashout own" on public.bets;
create policy "bets cashout own" on public.bets for update to authenticated
  using ((select auth.uid()) = user_id and status = 'open')
  with check ((select auth.uid()) = user_id and status = 'cashout' and settled_by = 'player');

-- Admin : payer un coupon en cours tout de suite (gain complet = mise × cote).
create or replace function public.admin_pay_bet(_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  update public.bets set status = 'won', payout = floor(stake * odd), settled_by = 'admin', credited = false, settled_at = now()
    where id = _id and status = 'open';
  if not found then raise exception 'bet not open'; end if;
  perform public.log_action('bet.paid_in_advance', jsonb_build_object('bet', _id));
end $$;

-- Admin : rembourser la mise d'un coupon perdu (ou encore en cours).
create or replace function public.admin_refund_bet(_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  update public.bets set status = 'refunded', payout = stake, settled_by = 'admin', credited = false, settled_at = now()
    where id = _id and status in ('open','lost');
  if not found then raise exception 'bet not refundable'; end if;
  perform public.log_action('bet.stake_refunded', jsonb_build_object('bet', _id));
end $$;

-- Joueur : confirme qu'un paiement admin a été ajouté à son solde.
create or replace function public.mark_bet_credited(_id text)
returns void language sql security definer set search_path = public as $$
  update public.bets set credited = true where id = _id and user_id = auth.uid();
$$;

revoke execute on function public.admin_pay_bet(text), public.admin_refund_bet(text), public.mark_bet_credited(text) from public, anon;
grant execute on function public.admin_pay_bet(text), public.admin_refund_bet(text), public.mark_bet_credited(text) to authenticated;

-- Retrait d'investissement : n'importe quel montant disponible.
create or replace function public.withdrawal_before_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
declare flagged boolean;
begin
  select withdraw_verification_required into flagged from public.profiles where id = new.user_id;
  new.extra_verification := new.amount > 3000;
  new.status := case when new.extra_verification then 'reviewing' else 'pending' end;
  if new.source = 'game' then
    if new.amount > 3000 then
      update public.profiles set withdraw_verification_required = true where id = new.user_id;
      if not exists (
        select 1 from public.kyc_requests k
        where k.user_id = new.user_id and k.status in ('pending','approved')
      ) then
        raise exception 'identity document required';
      end if;
    elsif coalesce(flagged, false) and not exists (
      select 1 from public.kyc_requests k
      where k.user_id = new.user_id and k.status = 'approved'
    ) then
      raise exception 'approved identity required before any further withdrawal';
    end if;
  elsif new.source = 'investment' then
    if not exists (
      select 1 from public.kyc_requests k
      where k.user_id = new.user_id and k.status = 'approved'
    ) then
      raise exception 'approved identity required';
    end if;
    if new.investment_id is null then raise exception 'investment required'; end if;
    if new.amount <= 0 then raise exception 'amount required'; end if;
    update public.investments set withdrawn = withdrawn + new.amount
      where id = new.investment_id and user_id = new.user_id
        and public.investment_available(amount, rate_ppm, started_at, ends_at, withdrawn) >= new.amount;
    if not found then raise exception 'insufficient investment balance'; end if;
  end if;
  return new;
end $$;
