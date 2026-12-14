-- V23 — Refus à tout moment, bouton « Perdu », « Payer » sur un coupon perdu, nettoyage des comptes sans dépôt.
-- À exécuter une fois dans Supabase → SQL Editor (après SQL-V14 et SQL-V22).

-- 1. Refuser à n'importe quel moment : le coupon est annulé, sans gain ni remboursement.
--    Si un gain avait déjà été versé au joueur, il est repris sur son solde.
create or replace function public.admin_refuse_bet(_id text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bets;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  select * into b from public.bets where id = _id for update;
  if not found or b.status = 'refused' then raise exception 'bet not refusable'; end if;
  if b.payout > 0 and b.credited then
    update public.wallet_state
      set state = jsonb_set(state, '{balance}', to_jsonb(greatest(0, coalesce((state->>'balance')::numeric, 0) - b.payout)::bigint)),
          version = version + 1, updated_at = now()
      where user_id = b.user_id;
  end if;
  update public.bets set status = 'refused', payout = 0, settled_by = 'admin', credited = false, settled_at = now() where id = _id;
  perform public.log_action('bet.refused', jsonb_build_object('bet', _id, 'previous', b.status));
end $$;

-- 2. Coupon terminé : l'admin choisit « Perdu »…
create or replace function public.admin_lose_bet(_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  update public.bets set status = 'lost', payout = 0, settled_by = 'admin', credited = false, settled_at = now()
    where id = _id and status = 'open';
  if not found then raise exception 'bet not open'; end if;
  perform public.log_action('bet.lost', jsonb_build_object('bet', _id));
end $$;
revoke execute on function public.admin_lose_bet(text) from public, anon;
grant execute on function public.admin_lose_bet(text) to authenticated;

-- …ou « Payer » (aussi possible sur un coupon marqué perdu par erreur)
create or replace function public.admin_pay_bet(_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  update public.bets set status = 'won', payout = floor(stake * odd), settled_by = 'admin', credited = false, settled_at = now()
    where id = _id and status in ('open','lost');
  if not found then raise exception 'bet not payable'; end if;
  perform public.log_action('bet.paid', jsonb_build_object('bet', _id));
end $$;

-- 3. Nettoyage : comptes sans aucune recharge validée (admins exclus)
--    → tous leurs coupons supprimés, solde et bonus remis à 0.
with sans_depot as (
  select u.id from auth.users u
  where not public.is_admin(u.id)
    and not exists (select 1 from public.wallet_credits c where c.user_id = u.id and c.kind in ('deposit','admin','battery') and c.amount > 0)
)
delete from public.bets where user_id in (select id from sans_depot);

update public.wallet_state w
  set state = w.state || jsonb_build_object('balance', 0, 'bonus', 0, 'bets', '[]'::jsonb, 'slip', '[]'::jsonb),
      version = w.version + 1, updated_at = now()
  where not public.is_admin(w.user_id)
    and not exists (select 1 from public.wallet_credits c where c.user_id = w.user_id and c.kind in ('deposit','admin','battery') and c.amount > 0);
