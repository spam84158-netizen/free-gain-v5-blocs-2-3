alter table public.deposits add column fee integer not null default 0, add column net integer not null default 0, add column recipient_number text;
alter table public.withdrawals add column fee integer not null default 0, add column net integer not null default 0, add column recipient_name text;

create or replace function public.deposit_fee(_amount integer) returns integer language sql immutable as $$ select floor(_amount * 0.15)::integer $$;
create or replace function public.withdraw_fee(_amount integer) returns integer language sql immutable as $$ select case when _amount >= 3000 then floor(_amount * 0.20)::integer else 0 end $$;

create or replace function public.deposit_before_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  new.status := 'pending';
  new.review_level := case when new.amount < 3000 then 'normal' when new.amount = 3000 then 'extra' else 'enhanced' end;
  new.fee := public.deposit_fee(new.amount);
  new.net := new.amount - new.fee;
  return new;
end $$;

create or replace function public.withdrawal_fee_before_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  new.fee := public.withdraw_fee(new.amount);
  new.net := new.amount - new.fee;
  return new;
end $$;
create trigger withdrawal_fee_before_insert before insert on public.withdrawals for each row execute function public.withdrawal_fee_before_insert();

insert into public.app_settings (key, value) values ('accounts', '{
  "wave":{"enabled":true,"number":"","name":""},
  "orange":{"enabled":true,"number":"","name":""},
  "mtn":{"enabled":true,"number":"","name":""},
  "moov":{"enabled":true,"number":"","name":""},
  "celpaid":{"enabled":false,"number":"","name":""}}') on conflict (key) do nothing;

create or replace function public.admin_set_setting(_key text, _value jsonb)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _key not in ('games','limits','comments','telegram','notifications','animations','accounts') then raise exception 'bad key'; end if;
  insert into public.app_settings (key, value, updated_at) values (_key, _value, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public.log_action('setting.update', jsonb_build_object('key', _key, 'value', _value));
end $$;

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
      insert into public.wallet_credits (user_id, amount, label, kind) values (r.user_id, r.net, 'Dépôt ' || r.method || ' (net de frais)', 'deposit');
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