-- 0008 — Dossier privé des captures de paiement (absent des migrations précédentes) + numéros de réception.
insert into storage.buckets (id, name, public, file_size_limit)
values ('proofs', 'proofs', false, 10485760)
on conflict (id) do nothing;

-- Wave et MTN actifs (numéro de réception), Orange / Moov / Celpaid masqués.
insert into public.app_settings (key, value) values ('accounts',
  '{"wave":{"enabled":true,"number":"0565313998","name":""},"mtn":{"enabled":true,"number":"0565313998","name":""},"orange":{"enabled":false,"number":"","name":""},"moov":{"enabled":false,"number":"","name":""},"celpaid":{"enabled":false,"number":"","name":""}}')
on conflict (key) do update set value = excluded.value, updated_at = now();
