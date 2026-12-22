create table if not exists public.payment_numbers (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  phone text not null check (phone ~ '^\+?[0-9]{8,15}$'),
  name text not null default 'Moi',
  primary key (user_id, phone));
alter table public.payment_numbers enable row level security;
drop policy if exists pn_own on public.payment_numbers;
create policy pn_own on public.payment_numbers for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.payment_numbers to authenticated;
create or replace function public.pn_max3() returns trigger language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  if (select count(*) from public.payment_numbers where user_id = new.user_id and phone <> new.phone) >= 3 then raise exception 'max_numbers'; end if;
  return new;
end $$;
drop trigger if exists pn_max3 on public.payment_numbers;
create trigger pn_max3 before insert on public.payment_numbers for each row execute function public.pn_max3();

create table if not exists public.user_identity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null, birth_date date not null, accepted_at timestamptz not null default now());
alter table public.user_identity enable row level security;
drop policy if exists ui_read on public.user_identity;
create policy ui_read on public.user_identity for select to authenticated using (user_id = auth.uid());
grant select on public.user_identity to authenticated;
create or replace function public.save_identity(_name text, _birth date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or length(trim(_name)) < 2 then raise exception 'invalid'; end if;
  if _birth > current_date - interval '18 years' then raise exception 'underage'; end if;
  insert into user_identity(user_id, full_name, birth_date) values (auth.uid(), left(trim(_name),60), _birth) on conflict (user_id) do nothing;
end $$;
revoke execute on function public.save_identity(text,date) from public, anon;
grant execute on function public.save_identity(text,date) to authenticated;
notify pgrst, 'reload schema';
