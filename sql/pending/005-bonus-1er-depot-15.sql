-- 005 : bonus du 1er dépôt = 15 % du dépôt, dès 5 000 F, compte vérifié (pièce d'identité approuvée) uniquement.
-- Désactive aussi le bonus quotidien. Relançable sans risque.
-- Prérequis : public.wallet_credits (kind, source_id), public.deposits (amount), public.profiles (welcome_bonus), public.kyc_requests.

create or replace function public.fg_welcome_bonus_15()
returns trigger language plpgsql security definer set search_path = public as $$
declare dep_amount numeric; verified boolean;
begin
  if new.kind is distinct from 'welcome' then return new; end if;
  select amount into dep_amount from public.deposits where id = new.source_id;
  select exists (select 1 from public.kyc_requests k where k.user_id = new.user_id and k.status = 'approved') into verified;
  if dep_amount is null or dep_amount < 5000 or not verified then
    -- Pas éligible : pas de bonus, et le droit au bonus n'est pas consommé.
    update public.profiles set welcome_bonus = false where id = new.user_id;
    return null;
  end if;
  new.amount := floor(dep_amount * 0.15);
  new.label := 'Bonus 1er dépôt (15 %)';
  return new;
end $$;

drop trigger if exists fg_welcome_bonus_15 on public.wallet_credits;
create trigger fg_welcome_bonus_15 before insert on public.wallet_credits
  for each row execute function public.fg_welcome_bonus_15();

-- Bonus quotidien : désactivé côté base.
create or replace function public.claim_daily()
returns integer language plpgsql security definer set search_path = public as $$
begin
  raise exception 'daily bonus disabled';
end $$;
