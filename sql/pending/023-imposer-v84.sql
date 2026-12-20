-- 023 — IMPOSER la v84 : à exécuter SEULEMENT quand richfreegain.com/version.json affiche déjà v84.
-- Effet : toute application restée en v81 ou avant voit la page de mise à jour obligatoire, et ses actions
-- (paris, dépôts, retraits, casino) sont refusées tant qu'elle n'est pas à jour.
-- Ne JAMAIS l'exécuter avant que le site soit en v84 : tout le monde serait bloqué sans pouvoir se mettre à jour.
-- Annuler :  update public.app_settings set value = '{"build": 0}' where key = 'min_build';
insert into public.app_settings (key, value) values ('min_build', '{"build": 84}'::jsonb)
on conflict (key) do update set value = excluded.value;
