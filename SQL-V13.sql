-- v13 — Dossiers privés pour la carte d'identité (kyc) et les captures de paiement (proofs).
-- Corrige « Envoi impossible » quand un dossier ou une policy manque. Peut être relancé sans risque.
insert into storage.buckets (id, name, public, file_size_limit) values ('kyc', 'kyc', false, 26214400) on conflict (id) do update set file_size_limit = 26214400;
insert into storage.buckets (id, name, public, file_size_limit) values ('proofs', 'proofs', false, 26214400) on conflict (id) do update set file_size_limit = 26214400;

drop policy if exists "kyc own upload" on storage.objects;
create policy "kyc own upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "kyc own update" on storage.objects;
create policy "kyc own update" on storage.objects for update to authenticated
  using (bucket_id = 'kyc' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "kyc own or admin read" on storage.objects;
create policy "kyc own or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'kyc' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin((select auth.uid())))));

drop policy if exists "proofs own upload" on storage.objects;
create policy "proofs own upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "proofs own update" on storage.objects;
create policy "proofs own update" on storage.objects for update to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "proofs own or admin read" on storage.objects;
create policy "proofs own or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin((select auth.uid())))));
