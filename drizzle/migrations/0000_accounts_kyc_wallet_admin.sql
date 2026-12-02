create type public.app_role as enum ('admin', 'moderator', 'user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  email text,
  status text not null default 'active',
  last_daily date,
  welcome_bonus boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
create table public.kyc_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  front_path text not null,
  back_path text not null,
  status text not null default 'pending',
  note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index kyc_requests_user_idx on public.kyc_requests (user_id, created_at desc);
create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  amount integer not null check (amount >= 2000),
  method text not null,
  account text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index deposits_user_idx on public.deposits (user_id, created_at desc);
create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  amount integer not null check (amount >= 5000),
  method text not null,
  account text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index withdrawals_user_idx on public.withdrawals (user_id, created_at desc);
create table public.wallet_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  amount integer not null,
  label text not null,
  kind text not null default 'deposit',
  applied boolean not null default false,
  created_at timestamptz not null default now()
);
create index wallet_credits_user_idx on public.wallet_credits (user_id, applied);

grant select on public.profiles to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;
grant all on public.profiles to service_role;
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
grant select, insert on public.kyc_requests to authenticated;
grant all on public.kyc_requests to service_role;
grant select, insert on public.deposits to authenticated;
grant all on public.deposits to service_role;
grant select, insert on public.withdrawals to authenticated;
grant all on public.withdrawals to service_role;
grant select on public.wallet_credits to authenticated;
grant all on public.wallet_credits to service_role;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.kyc_requests enable row level security;
alter table public.deposits enable row level security;
alter table public.withdrawals enable row level security;
alter table public.wallet_credits enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Own or admin read profiles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Own profile update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Own roles read" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Own or admin read kyc" on public.kyc_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Own kyc insert" on public.kyc_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');
create policy "Own or admin read deposits" on public.deposits for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Own deposit insert" on public.deposits for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');
create policy "Own or admin read withdrawals" on public.withdrawals for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Own withdrawal insert" on public.withdrawals for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending'
    and exists (select 1 from public.kyc_requests k where k.user_id = (select auth.uid()) and k.status = 'approved')
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'active'));
create policy "Own or admin read credits" on public.wallet_credits for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- signup: profile + first account becomes admin
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
          new.raw_user_meta_data->>'avatar_url', new.email)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- player: collect admin credits once
create or replace function public.collect_credits()
returns table (id uuid, amount integer, label text, kind text)
language plpgsql security definer set search_path = public
as $$
begin
  return query
  update public.wallet_credits c set applied = true
  where c.user_id = auth.uid() and c.applied = false
  returning c.id, c.amount, c.label, c.kind;
end $$;
revoke execute on function public.collect_credits() from public, anon;
grant execute on function public.collect_credits() to authenticated;

-- player: daily 500 F, once per calendar day (server-enforced)
create or replace function public.claim_daily()
returns integer language plpgsql security definer set search_path = public
as $$
declare d date := (now() at time zone 'Africa/Abidjan')::date;
begin
  update public.profiles set last_daily = d
  where id = auth.uid() and status = 'active' and (last_daily is null or last_daily < d);
  if not found then return 0; end if;
  return 500;
end $$;
revoke execute on function public.claim_daily() from public, anon;
grant execute on function public.claim_daily() to authenticated;

-- admin actions
create or replace function public.admin_review(_table text, _id uuid, _approve boolean)
returns void language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'forbidden'; end if;
  if _table = 'kyc' then
    update public.kyc_requests set status = case when _approve then 'approved' else 'rejected' end, reviewed_at = now()
    where id = _id and status = 'pending';
  elsif _table = 'deposit' then
    update public.deposits set status = case when _approve then 'approved' else 'rejected' end, reviewed_at = now()
    where id = _id and status = 'pending' returning * into r;
    if found and _approve then
      insert into public.wallet_credits (user_id, amount, label, kind) values (r.user_id, r.amount, 'Dépôt ' || r.method, 'deposit');
      if r.amount >= 2000 and exists (select 1 from public.profiles where id = r.user_id and not welcome_bonus) then
        update public.profiles set welcome_bonus = true where id = r.user_id;
        insert into public.wallet_credits (user_id, amount, label, kind) values (r.user_id, 5000, 'Bonus 1er dépôt', 'welcome');
      end if;
    end if;
  elsif _table = 'withdrawal' then
    update public.withdrawals set status = case when _approve then 'paid' else 'rejected' end, reviewed_at = now()
    where id = _id and status = 'pending' returning * into r;
    if found and not _approve then
      insert into public.wallet_credits (user_id, amount, label, kind) values (r.user_id, r.amount, 'Retrait refusé (remboursement)', 'refund');
    end if;
  else raise exception 'bad table'; end if;
end $$;
revoke execute on function public.admin_review(text, uuid, boolean) from public, anon;
grant execute on function public.admin_review(text, uuid, boolean) to authenticated;

create or replace function public.admin_set_status(_user uuid, _status text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'forbidden'; end if;
  if _status not in ('active', 'blocked') then raise exception 'bad status'; end if;
  update public.profiles set status = _status where id = _user;
end $$;
revoke execute on function public.admin_set_status(uuid, text) from public, anon;
grant execute on function public.admin_set_status(uuid, text) to authenticated;

create or replace function public.admin_credit(_user uuid, _amount integer, _label text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'forbidden'; end if;
  if _amount = 0 then raise exception 'amount'; end if;
  insert into public.wallet_credits (user_id, amount, label, kind) values (_user, _amount, coalesce(nullif(_label, ''), 'Crédit administrateur'), 'admin');
end $$;
revoke execute on function public.admin_credit(uuid, integer, text) from public, anon;
grant execute on function public.admin_credit(uuid, integer, text) to authenticated;

-- kyc storage: own folder, admins read all
create policy "kyc own upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "kyc own or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'kyc' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.has_role((select auth.uid()), 'admin'))));