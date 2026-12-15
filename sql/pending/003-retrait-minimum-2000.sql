-- 003 — Retrait minimum fixé à 2 000 F CFA (MIN_WITHDRAW = 2000 dans src/lib/rules.ts).
-- À exécuter UNE fois dans Supabase → SQL Editor → Run. Peut être relancé sans risque. Aucune donnée supprimée.
-- Prérequis : tables public.app_settings et public.withdrawals (déjà en place chez vous).
-- Les retraits d'investissement (source = 'investment') gardent leur propre minimum et ne sont pas concernés.

-- 1. Réglage lu par le panneau d'administration (Admin → Réglages → Limites)
insert into public.app_settings (key, value)
values ('limits', '{"min_withdraw": 2000}'::jsonb)
on conflict (key) do update
  set value = coalesce(public.app_settings.value, '{}'::jsonb) || '{"min_withdraw": 2000}'::jsonb;

-- 2. Contrôle côté base : une demande de retrait de jeu inférieure à 2 000 F est refusée,
--    même si elle ne passe pas par l'application.
create or replace function public.withdraw_min_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  min_amount integer := 2000;
begin
  if coalesce(to_jsonb(new)->>'source', 'game') <> 'investment' and new.amount < min_amount then
    raise exception 'min_withdraw: retrait minimum % F CFA', min_amount using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists withdraw_min_guard on public.withdrawals;
create trigger withdraw_min_guard
  before insert on public.withdrawals
  for each row execute function public.withdraw_min_guard();
