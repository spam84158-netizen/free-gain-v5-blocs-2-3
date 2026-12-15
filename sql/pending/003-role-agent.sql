-- 003 — Rôle « agent » (support). À exécuter SEUL, avant 004 : PostgreSQL n'autorise pas l'usage d'une
-- nouvelle valeur d'énumération dans la transaction qui la crée. Peut être relancé sans risque.
do $$ begin
  if exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = 'app_role') then
    alter type public.app_role add value if not exists 'agent';
  else
    raise notice 'Type public.app_role absent : le rôle agent sera géré uniquement par la table support_agents (004).';
  end if;
end $$;
