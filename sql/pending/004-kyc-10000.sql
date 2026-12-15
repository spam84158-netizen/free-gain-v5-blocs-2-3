-- 004 — Pièce d'identité exigée à partir de 10 000 F CFA (retraits). En dessous : aucune pièce.
-- À exécuter UNE fois dans Supabase → SQL Editor → Run. Peut être relancé sans risque. Aucune donnée supprimée.
-- Prérequis : public.app_settings et public.withdrawals (colonnes amount, status, extra_verification).

insert into public.app_settings (key, value)
values ('limits', '{"extra_verification_above": 10000}'::jsonb)
on conflict (key) do update
  set value = coalesce(public.app_settings.value, '{}'::jsonb) || '{"extra_verification_above": 10000}'::jsonb;

-- Déclencheur nommé « zz_ » pour passer en dernier, après l'ancien contrôle à 3 000 F.
create or replace function public.withdraw_kyc_10000()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.extra_verification := new.amount >= 10000;
  if new.amount < 10000 and new.status = 'reviewing' then
    new.status := 'pending';
  elsif new.amount >= 10000 and new.status = 'pending' then
    new.status := 'reviewing';
  end if;
  return new;
end;
$$;

drop trigger if exists zz_withdraw_kyc_10000 on public.withdrawals;
create trigger zz_withdraw_kyc_10000
  before insert on public.withdrawals
  for each row execute function public.withdraw_kyc_10000();
