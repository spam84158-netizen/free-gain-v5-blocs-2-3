create or replace function public.require_withdrawal_identity()
returns void language plpgsql security definer set search_path = public
as $$
begin
  update public.profiles set withdraw_verification_required = true
  where id = (select auth.uid()) and status = 'active';
  if not found then raise exception 'active account required'; end if;
  perform public.log_action('withdrawal.identity_required', jsonb_build_object('user', auth.uid()));
end $$;
revoke execute on function public.require_withdrawal_identity() from public, anon;
grant execute on function public.require_withdrawal_identity() to authenticated;

create or replace function public.withdrawal_before_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
declare flagged boolean;
begin
  select withdraw_verification_required into flagged from public.profiles where id = new.user_id;
  new.extra_verification := new.amount > 3000;
  new.status := case when new.extra_verification then 'reviewing' else 'pending' end;
  if new.source = 'game' then
    if new.amount > 3000 then
      update public.profiles set withdraw_verification_required = true where id = new.user_id;
      if not exists (
        select 1 from public.kyc_requests k
        where k.user_id = new.user_id and k.status in ('pending','approved')
      ) then
        raise exception 'identity document required';
      end if;
    elsif coalesce(flagged, false) and not exists (
      select 1 from public.kyc_requests k
      where k.user_id = new.user_id and k.status = 'approved'
    ) then
      raise exception 'approved identity required before any further withdrawal';
    end if;
  elsif new.source = 'investment' then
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

comment on column public.profiles.withdraw_verification_required is 'Set by a withdrawal attempt above 3 000 F. While set, every later withdrawal requires an approved KYC, including smaller amounts.';