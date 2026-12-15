-- 007 : bonus quotidien rare = 500 F, une seule fois tous les 3 jours, contrôlé par la base.
-- À exécuter APRÈS 005 (qui l'avait désactivé). Relançable sans risque. Ne supprime aucune donnée.
-- Prérequis : public.profiles (last_daily date, status), public.wallet_credits (user_id, kind, amount).

-- Réclamer : refuse tant que 3 jours ne se sont pas écoulés (la mise à jour est atomique : deux clics = un seul paiement).
create or replace function public.claim_daily()
returns integer language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Africa/Abidjan')::date;
begin
  if auth.uid() is null then return 0; end if;
  if not exists (select 1 from public.wallet_credits c where c.user_id = auth.uid() and c.kind in ('deposit','admin','battery') and c.amount > 0) then
    return 0;
  end if;
  update public.profiles set last_daily = d
  where id = auth.uid() and status = 'active' and (last_daily is null or d - last_daily >= 3);
  if not found then return 0; end if;
  return 500;
end $$;
revoke execute on function public.claim_daily() from public, anon;
grant execute on function public.claim_daily() to authenticated;

-- Statut : nombre de jours à attendre (0 = disponible maintenant). Sert à afficher le bouton après un retour dans l'application.
create or replace function public.daily_status()
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(greatest(0, 3 - ((now() at time zone 'Africa/Abidjan')::date - p.last_daily)), 0)
  from public.profiles p where p.id = auth.uid();
$$;
revoke execute on function public.daily_status() from public, anon;
grant execute on function public.daily_status() to authenticated;
