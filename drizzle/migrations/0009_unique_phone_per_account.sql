-- 0009 — Un numéro de téléphone = un seul compte (et un compte = un seul numéro).
alter table public.profiles add column if not exists phone text;
create unique index if not exists profiles_phone_unique on public.profiles (phone) where phone is not null;

create or replace function public.claim_phone(_phone text)
returns void language plpgsql security definer set search_path = public
as $$
declare cur text;
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  if _phone !~ '^[0-9]{10}$' then raise exception 'bad_phone'; end if;
  select phone into cur from public.profiles where id = auth.uid();
  if cur is not null then
    if cur = _phone then return; end if;
    raise exception 'phone_mismatch';
  end if;
  if exists (select 1 from public.profiles where phone = _phone and id <> auth.uid()) then raise exception 'phone_taken'; end if;
  update public.profiles set phone = _phone where id = auth.uid();
exception when unique_violation then raise exception 'phone_taken';
end $$;
revoke execute on function public.claim_phone(text) from public, anon;
grant execute on function public.claim_phone(text) to authenticated;
