alter table public.deposits add column if not exists provider_session text;
create unique index if not exists deposits_provider_session_key on public.deposits (provider_session) where provider_session is not null;

create or replace function public.wave_confirm_deposit(_session text, _amount integer)
returns boolean language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  update public.deposits set status = 'approved', reviewed_at = now()
  where provider_session = _session and status = 'pending' and amount = _amount returning * into r;
  if not found then return false; end if;
  insert into public.wallet_credits (user_id, amount, label, kind) values (r.user_id, r.net, 'Dépôt Wave (net de frais)', 'deposit');
  if r.amount >= 2000 and exists (select 1 from public.profiles where id = r.user_id and not welcome_bonus) then
    update public.profiles set welcome_bonus = true where id = r.user_id;
    insert into public.wallet_credits (user_id, amount, label, kind) values (r.user_id, 5000, 'Bonus 1er dépôt', 'welcome');
  end if;
  return true;
end $$;
revoke execute on function public.wave_confirm_deposit(text, integer) from public, anon, authenticated;
grant execute on function public.wave_confirm_deposit(text, integer) to service_role;