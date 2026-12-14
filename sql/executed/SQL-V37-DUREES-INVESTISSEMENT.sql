-- ============================================================================
-- FREE GAIN — V37 : durées d'investissement 1 semaine, 2 semaines, 3 semaines, 1 mois
-- À exécuter UNE fois dans l'éditeur SQL de votre Supabase, avant de publier la v37.
-- Sans risque : ne modifie aucune ligne, aucun solde, aucun taux.
-- Les anciens placements de 90 et 180 jours restent valables jusqu'à leur terme.
-- ============================================================================

-- 1. Dépôts directs en investissement
alter table public.deposits drop constraint if exists deposits_duration_check;
alter table public.deposits add constraint deposits_duration_check
  check (duration_days in (7, 14, 21, 30, 90, 180));

-- 2. Investissements : remplace toute ancienne limite de durée, quel que soit son nom
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.investments'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%duration_days%'
  loop
    execute format('alter table public.investments drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.investments add constraint investments_duration_check
  check (duration_days in (7, 14, 21, 30, 90, 180));
