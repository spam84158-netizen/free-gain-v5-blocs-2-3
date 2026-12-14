-- V26 — Correctif envoi de la capture de paiement (dossier « proofs »).
-- OPTIONNEL : seulement si l'envoi de la capture échoue encore après la mise à jour du site.
-- Nouveau nom, sans conflit avec les anciens SQL. Peut être relancé sans risque (aucune table touchée, aucune donnée supprimée).
insert into storage.buckets (id, name, public, file_size_limit)
values ('proofs', 'proofs', false, 26214400)
on conflict (id) do update set file_size_limit = 26214400;

drop policy if exists "proofs v26 upload" on storage.objects;
create policy "proofs v26 upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "proofs v26 update" on storage.objects;
create policy "proofs v26 update" on storage.objects for update to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "proofs v26 read" on storage.objects;
create policy "proofs v26 read" on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin((select auth.uid())))));
