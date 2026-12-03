-- V22 — Recharge obligatoire avant tout bonus, dépôt dès 3 000 F, retrait dès 2 000 F.
-- À exécuter une fois dans Supabase → SQL Editor (après SQL-V14.sql).

-- 1. Dépôts : minimum 3 000 F (les anciennes demandes ne sont pas touchées)
alter table public.deposits drop constraint if exists deposits_amount_check;
alter table public.deposits add constraint deposits_amount_check check (amount >= 3000) not valid;

-- 2. Retraits du compte : minimum 2 000 F (retraits d'investissement inchangés)
alter table public.withdrawals drop constraint if exists withdrawals_amount_check;
alter table public.withdrawals add constraint withdrawals_amount_check
  check (coalesce(source, 'wallet') = 'investment' or amount >= 2000) not valid;

-- 3. Bonus quotidien : rien tant qu'aucune recharge n'a été validée
create or replace function public.claim_daily()
returns integer language plpgsql security definer set search_path = public
as $$
declare d date := (now() at time zone 'Africa/Abidjan')::date;
begin
  if not exists (select 1 from public.wallet_credits c where c.user_id = auth.uid() and c.kind in ('deposit','admin','battery') and c.amount > 0) then
    return 0;
  end if;
  update public.profiles set last_daily = d
  where id = auth.uid() and status = 'active' and (last_daily is null or last_daily < d);
  if not found then return 0; end if;
  return 500;
end $$;
revoke execute on function public.claim_daily() from public, anon;
grant execute on function public.claim_daily() to authenticated;
