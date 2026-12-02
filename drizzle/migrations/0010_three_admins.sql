-- 0010 — Trois administrateurs autorisés (e-mail confirmé obligatoire côté serveur).
create or replace function public.is_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public, auth
as $$ select exists (select 1 from auth.users u where u.id = _user_id
  and lower(u.email) in ('mael91420@gmail.com','spam84158@gmail.com','yureijianyu@gmail.com')
  and u.email_confirmed_at is not null) $$;
revoke execute on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated, service_role;

delete from public.user_roles r using auth.users u
  where r.role = 'admin' and r.user_id = u.id
  and lower(u.email) not in ('mael91420@gmail.com','spam84158@gmail.com','yureijianyu@gmail.com');
insert into public.user_roles (user_id, role)
  select id, 'admin' from auth.users
  where lower(email) in ('mael91420@gmail.com','spam84158@gmail.com','yureijianyu@gmail.com')
  on conflict do nothing;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
          new.raw_user_meta_data->>'avatar_url', new.email)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;
  if lower(new.email) in ('mael91420@gmail.com','spam84158@gmail.com','yureijianyu@gmail.com') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
