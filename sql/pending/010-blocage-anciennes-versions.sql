-- 010 — Les retraits et les jeux du casino sont refusés pour une ancienne version de l'application.
-- À exécuter UNE fois dans Supabase → SQL Editor → Run (après 006 et 009). Peut être relancé sans risque.
-- Prérequis : 006 (réglage min_build), fonctions wallet_commit (SQL-V24) et table public.withdrawals.
--
-- Fonctionnement : l'application envoie son numéro de build (en-tête x-app-build). Si ce numéro est inférieur au
-- minimum (app_settings.min_build), la base répond HTTP 426 et l'application affiche la page « Mise à jour disponible ».
-- Une très ancienne version qui n'envoie pas d'en-tête compte comme build 0 : elle est refusée aussi.
-- Rien n'est bloqué tant que min_build vaut 0 ou n'existe pas.
--   Activer :     update public.app_settings set value = '{"build": 48}' where key = 'min_build';
--   Désactiver :  update public.app_settings set value = '{"build": 0}'  where key = 'min_build';

-- Numéro de build envoyé par l'application (null = appel qui ne vient pas de l'API : éditeur SQL, tâches internes).
create or replace function public.client_build()
returns integer language plpgsql stable set search_path = public as $$
declare h text; v text;
begin
  h := current_setting('request.headers', true);
  if h is null or h = '' then return null; end if;
  v := (h::json) ->> 'x-app-build';
  if v ~ '^[0-9]{1,6}$' then return v::integer; end if;
  return 0;
end $$;

create or replace function public.assert_build_ok()
returns void language plpgsql stable security definer set search_path = public as $$
declare cb integer := public.client_build(); mb integer;
begin
  if cb is null then return; end if;
  select coalesce((value ->> 'build')::integer, 0) into mb from public.app_settings where key = 'min_build';
  if coalesce(mb, 0) > 0 and cb < mb then
    raise exception 'update_required' using errcode = 'PT426';
  end if;
end $$;
revoke all on function public.client_build(), public.assert_build_ok() from public, anon;
grant execute on function public.client_build(), public.assert_build_ok() to authenticated;

-- 1. Retraits (jeu et investissement) : refus à la création de la demande, jamais pour l'administration.
create or replace function public.withdrawals_build_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then perform public.assert_build_ok(); end if;
  return new;
end $$;
drop trigger if exists withdrawals_build_guard on public.withdrawals;
create trigger withdrawals_build_guard before insert on public.withdrawals
  for each row execute function public.withdrawals_build_guard();

-- 2. Casino : l'enregistrement des parties passe par wallet_commit. On garde la fonction d'origine sous le nom
--    wallet_commit_core et on place devant elle un contrôle de version (même nom, mêmes paramètres).
do $$
begin
  if to_regprocedure('public.wallet_commit_core(jsonb,bigint,uuid[])') is null then
    alter function public.wallet_commit(jsonb, bigint, uuid[]) rename to wallet_commit_core;
  end if;
end $$;

create or replace function public.wallet_commit(_state jsonb, _expected bigint, _applied uuid[] default '{}')
returns bigint language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_build_ok();
  return public.wallet_commit_core(_state, _expected, _applied);
end $$;

revoke all on function public.wallet_commit_core(jsonb, bigint, uuid[]) from public, anon, authenticated;
revoke all on function public.wallet_commit(jsonb, bigint, uuid[]) from public, anon;
grant execute on function public.wallet_commit(jsonb, bigint, uuid[]) to authenticated;
