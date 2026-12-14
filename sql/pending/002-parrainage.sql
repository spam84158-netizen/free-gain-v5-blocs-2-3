-- 002 — Parrainage individuel : un code unique et permanent par compte, attribution enregistrée en base.
-- À exécuter UNE fois dans Supabase → SQL Editor → Run, APRÈS 001. Peut être relancé sans risque. Aucune donnée supprimée.
-- Ne modifie aucune règle financière : aucune récompense n'est versée par ce script (le suivi admin existant reste la référence).
--
-- À VÉRIFIER DANS VOTRE BASE AVANT EXÉCUTION (l'état réel n'est pas connu depuis les fichiers) :
--   a) la table public.referrals existe-t-elle déjà ? Si oui, ce script la garde et ajoute seulement ce qui manque.
--   b) si elle contient deux lignes pour le même filleul (referred_id), l'index unique de l'étape 3 n'est pas créé
--      (un message NOTICE l'indique) : supprimez les doublons puis relancez le script.

-- 1. Colonnes sur les profils
alter table public.profiles add column if not exists referral_code text;
alter table public.profiles add column if not exists referred_by uuid references public.profiles(id) on delete set null;
alter table public.profiles add column if not exists referred_at timestamptz;

-- 2. Génération d'un code unique (FG + 5 caractères sans 0/O/1/I), avec gestion des collisions
create or replace function public.gen_referral_code()
returns text language plpgsql security definer set search_path = public as $$
declare alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; c text; i int; tries int := 0;
begin
  loop
    c := 'FG';
    for i in 1..5 loop c := c || substr(alphabet, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from public.profiles where referral_code = c);
    tries := tries + 1;
    if tries > 50 then raise exception 'referral code generation failed'; end if;
  end loop;
  return c;
end $$;
revoke execute on function public.gen_referral_code() from public, anon, authenticated;

-- Anciens comptes : un code individuel chacun (aucun parrain inventé)
do $$ declare r record; begin
  for r in select id from public.profiles where referral_code is null loop
    update public.profiles set referral_code = public.gen_referral_code() where id = r.id;
  end loop;
end $$;
create unique index if not exists profiles_referral_code_key on public.profiles (referral_code);

-- Nouveaux comptes : code attribué automatiquement ; code et parrain non modifiables ensuite
create or replace function public.profiles_referral_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.referral_code := public.gen_referral_code();
    new.referred_by := null; new.referred_at := null;
    return new;
  end if;
  if old.referral_code is not null then new.referral_code := old.referral_code;
  elsif new.referral_code is null then new.referral_code := public.gen_referral_code(); end if;
  if coalesce(current_setting('fg.ref_claim', true), '') <> '1' then
    new.referred_by := old.referred_by; new.referred_at := old.referred_at;
  end if;
  return new;
end $$;
drop trigger if exists profiles_referral_guard on public.profiles;
create trigger profiles_referral_guard before insert or update on public.profiles
  for each row execute function public.profiles_referral_guard();

-- 3. Table des parrainages (gardée telle quelle si elle existe déjà)
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'registered',
  reward integer not null default 0,
  created_at timestamptz not null default now()
);
do $$ begin
  create unique index if not exists referrals_referred_key on public.referrals (referred_id);
exception when others then
  raise notice 'Index unique referrals(referred_id) non créé : % — supprimez les doublons puis relancez.', sqlerrm;
end $$;
create index if not exists referrals_referrer_idx on public.referrals (referrer_id, created_at desc);
grant select on public.referrals to authenticated;
grant all on public.referrals to service_role;
alter table public.referrals enable row level security;
drop policy if exists "referrals read own or admin" on public.referrals;
create policy "referrals read own or admin" on public.referrals for select to authenticated
  using ((select auth.uid()) = referrer_id or (select public.is_admin((select auth.uid()))));

-- Relations fiables déjà présentes dans referrals : reportées sur le profil du filleul (sans rien inventer)
select set_config('fg.ref_claim', '1', false);
update public.profiles p set referred_by = r.referrer_id, referred_at = r.created_at
  from public.referrals r where r.referred_id = p.id and p.referred_by is null and r.referrer_id <> p.id;
select set_config('fg.ref_claim', '', false);

-- 4. Rattacher mon compte à un parrain (appelé une fois, juste après l'inscription)
--    Réponses : ok | already | self | unknown | late
create or replace function public.claim_referral(_code text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); me public.profiles; sponsor uuid;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into me from public.profiles where id = uid for update;
  if not found then return 'unknown'; end if;
  if me.referred_by is not null or exists (select 1 from public.referrals where referred_id = uid) then return 'already'; end if;
  -- Un compte ancien dont l'origine est inconnue ne peut pas se choisir un parrain après coup.
  if me.created_at < now() - interval '7 days' then return 'late'; end if;
  select id into sponsor from public.profiles where referral_code = upper(trim(_code));
  if sponsor is null then return 'unknown'; end if;
  if sponsor = uid then return 'self'; end if;
  perform set_config('fg.ref_claim', '1', true);
  update public.profiles set referred_by = sponsor, referred_at = now() where id = uid;
  perform set_config('fg.ref_claim', '', true);
  insert into public.referrals (referrer_id, referred_id, status, reward) values (sponsor, uid, 'registered', 0)
    on conflict do nothing;
  return 'ok';
end $$;
revoke execute on function public.claim_referral(text) from public, anon;
grant execute on function public.claim_referral(text) to authenticated;

-- 5. Mon tableau de bord de parrainage (code, filleuls, étapes réelles, récompenses enregistrées)
create or replace function public.my_referrals()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c text; list jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select referral_code into c from public.profiles where id = uid;
  if c is null then
    update public.profiles set referral_code = public.gen_referral_code() where id = uid returning referral_code into c;
  end if;
  select coalesce(jsonb_agg(x order by x->>'at' desc), '[]'::jsonb) into list from (
    select jsonb_build_object(
      'name', coalesce(nullif(split_part(coalesce(p.display_name, ''), ' ', 1), ''), 'Joueur'),
      'at', r.created_at,
      'status', r.status,
      'reward', r.reward,
      'deposited', exists (select 1 from public.wallet_credits w where w.user_id = r.referred_id and w.kind = 'deposit' and w.amount > 0),
      'verified', exists (select 1 from public.kyc_requests k where k.user_id = r.referred_id and k.status = 'approved')
    ) as x
    from public.referrals r left join public.profiles p on p.id = r.referred_id
    where r.referrer_id = uid
  ) t;
  return jsonb_build_object('code', c, 'friends', list);
end $$;
revoke execute on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated;

notify pgrst, 'reload schema';
