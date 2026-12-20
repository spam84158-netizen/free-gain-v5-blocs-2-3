-- 021 (facultatif) : exige le build 77 minimum. Les anciennes versions voient la page de mise à jour obligatoire
-- et leurs actions (paris, dépôts) sont refusées tant qu'elles ne sont pas à jour.
-- Sans ce script, la mise à jour s'affiche quand même chez tous (via public/version.json), mais n'est pas imposée côté serveur.
insert into public.app_settings (key, value) values ('min_build', '{"build": 77}'::jsonb)
on conflict (key) do update set value = excluded.value;
