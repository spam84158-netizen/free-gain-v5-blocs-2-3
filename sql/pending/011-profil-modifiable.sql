-- 011 — Profil modifiable (nom + photo) par le joueur.
-- Une fonction sécurisée change UNIQUEMENT le nom et la photo du compte connecté :
-- impossible de toucher au statut, au bonus ou aux vérifications. Relançable sans risque.

create or replace function public.update_my_profile(_name text, _avatar text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  n text := btrim(regexp_replace(coalesce(_name, ''), '\s+', ' ', 'g'));
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if char_length(n) < 2 or char_length(n) > 24 then raise exception 'invalid_name'; end if;
  -- photo : image encodée (data:image/...) de 200 Ko maximum, ou vide pour la retirer
  if _avatar is not null and (_avatar !~ '^data:image/(jpeg|png|webp);base64,' or char_length(_avatar) > 280000) then
    raise exception 'invalid_avatar';
  end if;
  update public.profiles set display_name = n, avatar_url = _avatar where id = auth.uid();
end;
$$;

revoke all on function public.update_my_profile(text, text) from public, anon;
grant execute on function public.update_my_profile(text, text) to authenticated;
