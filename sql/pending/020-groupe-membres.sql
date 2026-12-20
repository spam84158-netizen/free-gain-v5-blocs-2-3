-- 020 — Communauté : liste des membres (NOM + PHOTO seulement, jamais d'e-mail).
-- Prérequis : 019 (tables group_*), public.profiles, public.is_admin(uuid).
-- Sans ce script, la liste des membres n'affiche que les membres fictifs (rien ne casse).
create or replace function public.group_members_list()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', x.nm, 'avatar', x.av) order by x.nm), '[]'::jsonb)
  from (
    select case when nullif(trim(p.display_name), '') is null or p.display_name like '%@%' or lower(p.display_name) like '%petit groupe%' or lower(p.display_name) like '%communauté%'
                then 'Joueur' else left(trim(p.display_name), 40) end as nm,
           p.avatar_url as av
    from public.profiles p
    where not exists (select 1 from public.group_left l where l.user_id = p.id)
      and coalesce(p.status, '') <> 'blocked'
      and not public.is_admin(p.id)
    order by p.created_at desc nulls last
    limit 500
  ) x
  where auth.uid() is not null
    and not exists (select 1 from public.group_left where user_id = auth.uid());
$$;
revoke execute on function public.group_members_list() from public, anon;
grant execute on function public.group_members_list() to authenticated;
