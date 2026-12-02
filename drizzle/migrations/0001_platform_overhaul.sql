create or replace function public.is_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public, auth
as $$ select exists (select 1 from auth.users u where u.id = _user_id and lower(u.email) = 'yureijianyu@gmail.com' and u.email_confirmed_at is not null) $$;
revoke execute on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated, service_role;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select case when _role = 'admin' then public.is_admin(_user_id)
  else exists (select 1 from public.user_roles where user_id = _user_id and role = _role) end $$;

delete from public.user_roles r using auth.users u where r.role = 'admin' and r.user_id = u.id and lower(u.email) <> 'yureijianyu@gmail.com';
insert into public.user_roles (user_id, role) select id, 'admin' from auth.users where lower(email) = 'yureijianyu@gmail.com' on conflict do nothing;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
          new.raw_user_meta_data->>'avatar_url', new.email)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;
  if lower(new.email) = 'yureijianyu@gmail.com' then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;

create table public.activity_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  ref_id uuid,
  user_id uuid,
  amount integer,
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
grant select on public.activity_log to authenticated;
grant all on public.activity_log to service_role;
grant select on public.admin_notifications to authenticated;
grant all on public.admin_notifications to service_role;
alter table public.activity_log enable row level security;
alter table public.admin_notifications enable row level security;
create policy "Admin read log" on public.activity_log for select to authenticated using ((select public.is_admin((select auth.uid()))));
create policy "Admin read notifications" on public.admin_notifications for select to authenticated using ((select public.is_admin((select auth.uid()))));

create or replace function public.log_action(_action text, _details jsonb)
returns void language sql security definer set search_path = public
as $$ insert into public.activity_log (actor, action, details) values (auth.uid(), _action, coalesce(_details, '{}')) $$;
revoke execute on function public.log_action(text, jsonb) from public, anon, authenticated;

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
grant select on public.app_settings to anon, authenticated;
grant all on public.app_settings to service_role;
alter table public.app_settings enable row level security;
create policy "Settings readable" on public.app_settings for select to anon, authenticated using (true);
insert into public.app_settings (key, value) values
  ('games', '{"penalty":{"enabled":true,"difficulty":"normal"},"free-plane":{"enabled":true,"rtp":96},"fox-rocket":{"enabled":true,"rtp":96}}'),
  ('limits', '{"min_deposit":1000,"min_withdraw":1000,"wager_multiplier":2,"extra_verification_above":3000,"invest_max":500000,"invest_withdraw_min":5000}'),
  ('comments', '{"enabled":true,"show_demo":true}'),
  ('telegram', '{"enabled":true,"name":"SeenSnow Cloud","url":"https://t.me/SeenSnow_Cloud","description":"Retrouvez nos actualités et prédictions."}'),
  ('notifications', '{"deposits":true,"withdrawals":true,"investments":true}'),
  ('animations', '{"win":true,"loss":true}')
on conflict (key) do nothing;

create or replace function public.admin_set_setting(_key text, _value jsonb)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _key not in ('games','limits','comments','telegram','notifications','animations') then raise exception 'bad key'; end if;
  insert into public.app_settings (key, value, updated_at) values (_key, _value, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public.log_action('setting.update', jsonb_build_object('key', _key, 'value', _value));
end $$;
revoke execute on function public.admin_set_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_setting(text, jsonb) to authenticated;

alter table public.deposits drop constraint if exists deposits_amount_check;
alter table public.deposits add constraint deposits_amount_check check (amount >= 1000);
alter table public.deposits add column proof_path text, add column reference text, add column review_level text not null default 'normal';

create or replace function public.deposit_before_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  new.status := 'pending';
  new.review_level := case when new.amount < 3000 then 'normal' when new.amount = 3000 then 'extra' else 'enhanced' end;
  return new;
end $$;
create trigger deposit_before_insert before insert on public.deposits for each row execute function public.deposit_before_insert();

alter table public.withdrawals drop constraint if exists withdrawals_amount_check;
alter table public.withdrawals add constraint withdrawals_amount_check check (amount >= 1000);
alter table public.withdrawals add column source text not null default 'game' check (source in ('game','investment')),
  add column investment_id uuid, add column extra_verification boolean not null default false;
alter table public.profiles add column withdraw_verification_required boolean not null default false;

drop policy if exists "Own withdrawal insert" on public.withdrawals;
create policy "Own withdrawal insert" on public.withdrawals for insert to authenticated
  with check (user_id = (select auth.uid()) and status in ('pending','reviewing')
    and exists (select 1 from public.kyc_requests k where k.user_id = (select auth.uid()) and k.status = 'approved')
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'active'));

create table public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  amount integer not null check (amount between 500 and 500000),
  duration_days integer not null check (duration_days in (30, 90, 180)),
  rate_ppm integer not null default 0,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null default now(),
  withdrawn integer not null default 0 check (withdrawn >= 0),
  status text not null default 'active',
  created_at timestamptz not null default now()
);
create index investments_user_idx on public.investments (user_id, created_at desc);
grant select, insert on public.investments to authenticated;
grant all on public.investments to service_role;
alter table public.investments enable row level security;
create policy "Own or admin read investments" on public.investments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin((select auth.uid()))));
create policy "Own investment insert" on public.investments for insert to authenticated
  with check (user_id = (select auth.uid()));

create or replace function public.invest_rate_ppm(_amount integer)
returns integer language sql immutable as $$
  select case when _amount < 1000 then 100 when _amount < 5000 then 200 when _amount < 50000 then 400
              when _amount < 500000 then 600 else 700 end $$;

create or replace function public.investment_available(_amount integer, _rate integer, _start timestamptz, _end timestamptz, _withdrawn integer)
returns integer language sql stable as $$
  select greatest(0, floor(_amount::numeric * _rate / 1000000 * extract(epoch from (least(now(), _end) - _start)) / 86400)::integer
    + case when now() >= _end then _amount else 0 end - _withdrawn) $$;

create or replace function public.investment_before_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  new.rate_ppm := public.invest_rate_ppm(new.amount);
  new.started_at := now();
  new.ends_at := now() + make_interval(days => new.duration_days);
  new.withdrawn := 0;
  new.status := 'active';
  return new;
end $$;
create trigger investment_before_insert before insert on public.investments for each row execute function public.investment_before_insert();

create or replace function public.withdrawal_before_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
declare flagged boolean;
begin
  if new.amount > 3000 then
    update public.profiles set withdraw_verification_required = true where id = new.user_id;
  end if;
  select withdraw_verification_required into flagged from public.profiles where id = new.user_id;
  new.extra_verification := coalesce(flagged, false);
  new.status := case when new.extra_verification then 'reviewing' else 'pending' end;
  if new.source = 'investment' then
    if new.investment_id is null then raise exception 'investment required'; end if;
    if new.amount < 5000 then raise exception 'investment withdrawal minimum 5000'; end if;
    update public.investments set withdrawn = withdrawn + new.amount
      where id = new.investment_id and user_id = new.user_id
        and public.investment_available(amount, rate_ppm, started_at, ends_at, withdrawn) >= new.amount;
    if not found then raise exception 'insufficient investment balance'; end if;
  end if;
  return new;
end $$;
create trigger withdrawal_before_insert before insert on public.withdrawals for each row execute function public.withdrawal_before_insert();

create or replace function public.notify_admin()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.admin_notifications (kind, ref_id, user_id, amount, message)
  values (tg_argv[0], new.id, new.user_id, new.amount,
    case tg_argv[0] when 'deposit' then 'Nouveau dépôt à vérifier' when 'withdrawal' then 'Nouvelle demande de retrait' else 'Nouvel investissement' end);
  return new;
end $$;
create trigger deposits_notify after insert on public.deposits for each row execute function public.notify_admin('deposit');
create trigger withdrawals_notify after insert on public.withdrawals for each row execute function public.notify_admin('withdrawal');
create trigger investments_notify after insert on public.investments for each row execute function public.notify_admin('investment');

create table public.game_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  game text not null,
  started_at timestamptz not null,
  ended_at timestamptz not null default now(),
  stakes integer[] not null,
  odds numeric(10,2),
  multiplier numeric(10,2),
  result text not null,
  payout integer not null default 0 check (payout >= 0),
  events jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index game_rounds_idx on public.game_rounds (created_at desc);
create index game_rounds_user_idx on public.game_rounds (user_id, created_at desc);
grant select, insert on public.game_rounds to authenticated;
grant all on public.game_rounds to service_role;
alter table public.game_rounds enable row level security;
create policy "Own or admin read rounds" on public.game_rounds for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin((select auth.uid()))));
create policy "Own round insert" on public.game_rounds for insert to authenticated with check (user_id = (select auth.uid()));

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  author text not null check (char_length(author) between 1 and 40),
  rating integer not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 3 and 600),
  is_demo boolean not null default false,
  status text not null default 'pending' check (status in ('pending','visible','hidden')),
  created_at timestamptz not null default now()
);
create index comments_user_idx on public.comments (user_id);
grant select on public.comments to anon, authenticated;
grant insert (author, rating, body, user_id) on public.comments to authenticated;
grant all on public.comments to service_role;
alter table public.comments enable row level security;
create policy "Visible comments readable" on public.comments for select to anon, authenticated
  using (status = 'visible' or user_id = (select auth.uid()) or (select public.is_admin((select auth.uid()))));
create policy "Own comment insert" on public.comments for insert to authenticated
  with check (user_id = (select auth.uid()) and is_demo = false and status = 'pending');

create or replace function public.admin_moderate_comment(_id uuid, _action text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _action = 'delete' then delete from public.comments where id = _id;
  elsif _action in ('visible','hidden') then update public.comments set status = _action where id = _id;
  else raise exception 'bad action'; end if;
  perform public.log_action('comment.' || _action, jsonb_build_object('id', _id));
end $$;
revoke execute on function public.admin_moderate_comment(uuid, text) from public, anon;
grant execute on function public.admin_moderate_comment(uuid, text) to authenticated;

create or replace function public.admin_review(_table text, _id uuid, _approve boolean)
returns void language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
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
    update public.withdrawals set status = case when _approve then 'approved' else 'rejected' end, reviewed_at = now()
    where id = _id and status in ('pending','reviewing') returning * into r;
    if found and not _approve then
      if r.source = 'investment' then
        update public.investments set withdrawn = greatest(0, withdrawn - r.amount) where id = r.investment_id;
      else
        insert into public.wallet_credits (user_id, amount, label, kind) values (r.user_id, r.amount, 'Retrait refusé (remboursement)', 'refund');
      end if;
    end if;
  else raise exception 'bad table'; end if;
  if not found then raise exception 'already reviewed'; end if;
  perform public.log_action(_table || case when _approve then '.approve' else '.reject' end, jsonb_build_object('id', _id));
end $$;

create or replace function public.admin_withdrawal_status(_id uuid, _status text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _status = 'reviewing' then
    update public.withdrawals set status = 'reviewing' where id = _id and status = 'pending';
  elsif _status = 'paid' then
    update public.withdrawals set status = 'paid', reviewed_at = now() where id = _id and status = 'approved';
  else raise exception 'bad status'; end if;
  if not found then raise exception 'bad transition'; end if;
  perform public.log_action('withdrawal.' || _status, jsonb_build_object('id', _id));
end $$;
revoke execute on function public.admin_withdrawal_status(uuid, text) from public, anon;
grant execute on function public.admin_withdrawal_status(uuid, text) to authenticated;

create or replace function public.admin_set_status(_user uuid, _status text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _status not in ('active', 'blocked') then raise exception 'bad status'; end if;
  update public.profiles set status = _status where id = _user;
  perform public.log_action('user.' || _status, jsonb_build_object('user', _user));
end $$;

create or replace function public.admin_credit(_user uuid, _amount integer, _label text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _amount = 0 then raise exception 'amount'; end if;
  insert into public.wallet_credits (user_id, amount, label, kind) values (_user, _amount, coalesce(nullif(_label, ''), 'Crédit administrateur'), 'admin');
  perform public.log_action('user.credit', jsonb_build_object('user', _user, 'amount', _amount));
end $$;

create policy "proofs own upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "proofs own or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin((select auth.uid())))));