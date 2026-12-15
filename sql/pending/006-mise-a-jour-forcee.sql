-- 006 : numéro de build minimum exigé. Le serveur (Worker) lit cette valeur et refuse les anciennes versions (HTTP 426).
-- Pour forcer une mise à jour plus tard : update public.app_settings set value = '{"build": 44}' where key = 'min_build';
insert into public.app_settings (key, value) values ('min_build', '{"build": 43}'::jsonb)
on conflict (key) do update set value = excluded.value;
-- Lecture publique de ce réglage (le Worker utilise la clé publique) si une règle RLS bloque la lecture :
-- create policy "min_build lisible" on public.app_settings for select using (key = 'min_build');
