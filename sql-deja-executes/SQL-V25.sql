-- V25 — Nouveau lien et nouveau nom de la chaîne Telegram (valeur en ligne).
-- À exécuter une fois dans Supabase → SQL Editor. Garde activé, description et autres champs.
insert into public.app_settings (key, value)
values ('telegram', '{"name": "Free Gain 2", "url": "https://t.me/FreeGain1"}'::jsonb)
on conflict (key) do update set value = public.app_settings.value || excluded.value;
