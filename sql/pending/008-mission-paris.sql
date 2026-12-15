-- 008 : missions sécurisées. 100 F de bonus par mission, une fois tous les 3 jours, vérifiée par la base
-- (3 vrais paris dans public.bets). Relançable sans risque.
-- Prérequis : public.bets (user_id, created_at), public.wallet_credits (user_id, kind, amount), public.profiles (status).

create table if not exists public.mission_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  mission text not null,
  claimed_at timestamptz not null default now()
);
create index if not exists mission_claims_idx on public.mission_claims (user_id, mission, claimed_at desc);
alter table public.mission_claims enable row level security;
-- aucune policy : seules les fonctions ci-dessous (security definer) y accèdent.

create or replace function public.claim_mission(_m text)
returns integer language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); last_at timestamptz; n integer;
begin
  if uid is null or _m <> 'bets3' then return 0; end if;
  perform pg_advisory_xact_lock(hashtext('mission' || uid::text || _m));
  if not exists (select 1 from public.profiles p where p.id = uid and p.status = 'active') then return 0; end if;
  if not exists (select 1 from public.wallet_credits c where c.user_id = uid and c.kind in ('deposit','admin','battery') and c.amount > 0) then return 0; end if;
  select max(claimed_at) into last_at from public.mission_claims where user_id = uid and mission = _m;
  if last_at is not null and now() - last_at < interval '3 days' then return 0; end if;
  if _m = 'bets3' then
    select count(*) into n from public.bets b where b.user_id = uid and b.created_at > coalesce(last_at, '-infinity'::timestamptz) and b.created_at > now() - interval '1 day';
    if n < 3 then return 0; end if;
  end if;
  insert into public.mission_claims (user_id, mission) values (uid, _m);
  return 100;
end $$;
revoke execute on function public.claim_mission(text) from public, anon;
grant execute on function public.claim_mission(text) to authenticated;
drop function if exists public.claim_mission_bets();
