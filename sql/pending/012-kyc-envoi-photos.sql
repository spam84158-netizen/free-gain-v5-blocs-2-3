-- 012 — Envoi des photos : vérification d'identité (dossier « kyc ») et preuves de paiement (dossier « proofs »).
-- Corrige « Envoi de la photo impossible » / « failed … règles (row-level security) ».
-- À exécuter UNE fois dans Supabase → SQL Editor → Run. Peut être relancé sans risque.

-- 1) Les dossiers privés existent, acceptent toute photo, 25 Mo max.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kyc', 'kyc', false, 26214400, null)
on conflict (id) do update set public = false, file_size_limit = 26214400, allowed_mime_types = null;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 26214400, null)
on conflict (id) do update set public = false, file_size_limit = 26214400, allowed_mime_types = null;

-- 2) Règles d'accès : chaque joueur écrit et lit uniquement dans SON dossier (nom du dossier = son identifiant) ; l'administrateur lit tout.
do $$
declare b text;
begin
  foreach b in array array['kyc', 'proofs'] loop
    execute format('drop policy if exists %I on storage.objects', b || ' own upload');
    execute format('drop policy if exists %I on storage.objects', b || ' own update');
    execute format('drop policy if exists %I on storage.objects', b || ' own or admin read');
    execute format($p$create policy %I on storage.objects for insert to authenticated
      with check (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)$p$, b || ' own upload', b);
    execute format($p$create policy %I on storage.objects for update to authenticated
      using (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)
      with check (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)$p$, b || ' own update', b, b);
    execute format($p$create policy %I on storage.objects for select to authenticated
      using (bucket_id = %L and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin((select auth.uid())))))$p$, b || ' own or admin read', b);
  end loop;
end $$;

-- 3) Le dossier de vérification lui-même (table kyc_requests) : le joueur peut créer et lire SES demandes.
do $$
begin
  if to_regclass('public.kyc_requests') is not null then
    alter table public.kyc_requests enable row level security;
    grant select, insert on public.kyc_requests to authenticated;
    drop policy if exists fg_kyc_insert_own on public.kyc_requests;
    create policy fg_kyc_insert_own on public.kyc_requests for insert to authenticated with check (user_id = (select auth.uid()));
    drop policy if exists fg_kyc_select_own on public.kyc_requests;
    create policy fg_kyc_select_own on public.kyc_requests for select to authenticated
      using (user_id = (select auth.uid()) or (select public.is_admin((select auth.uid()))));
  end if;
end $$;
