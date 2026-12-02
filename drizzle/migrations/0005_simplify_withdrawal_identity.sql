drop policy if exists "Own withdrawal insert" on public.withdrawals;
create policy "Own withdrawal insert" on public.withdrawals for insert to authenticated
  with check (user_id = (select auth.uid()) and status in ('pending','reviewing')
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'active'));

create or replace function public.withdrawal_before_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  new.extra_verification := new.amount > 3000;
  new.status := case when new.extra_verification then 'reviewing' else 'pending' end;
  if new.source = 'game' and new.extra_verification and not exists (
    select 1 from public.kyc_requests k
    where k.user_id = new.user_id and k.status in ('pending','approved')
  ) then
    raise exception 'identity document required';
  end if;
  if new.source = 'investment' then
    if not exists (
      select 1 from public.kyc_requests k
      where k.user_id = new.user_id and k.status = 'approved'
    ) then
      raise exception 'approved identity required';
    end if;
    if new.investment_id is null then raise exception 'investment required'; end if;
    if new.amount < 5000 then raise exception 'investment withdrawal minimum 5000'; end if;
    update public.investments set withdrawn = withdrawn + new.amount
      where id = new.investment_id and user_id = new.user_id
        and public.investment_available(amount, rate_ppm, started_at, ends_at, withdrawn) >= new.amount;
    if not found then raise exception 'insufficient investment balance'; end if;
  end if;
  return new;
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
    if _approve and exists (
      select 1 from public.withdrawals w
      where w.id = _id and w.status in ('pending','reviewing') and w.extra_verification
        and not exists (select 1 from public.kyc_requests k where k.user_id = w.user_id and k.status = 'approved')
    ) then
      raise exception 'approved identity required';
    end if;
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

comment on column public.profiles.withdraw_verification_required is 'DEPRECATED: identity verification now depends only on each withdrawal amount, not on a permanent account flag.';