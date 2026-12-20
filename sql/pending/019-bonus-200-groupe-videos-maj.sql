-- 019 — Version 64 : bonus 200 %, identité coupée pour les retraits, anti-doublon des dépôts, vidéos dans les annonces,
--       « Petit groupe » (discussion de tous les joueurs) et notification de mise à jour réglable.
-- À exécuter UNE fois dans Supabase → SQL Editor → Run, après 018. Relançable sans risque. Aucune donnée supprimée.
-- Prérequis : 005 (déclencheur du bonus), 004, 016, public.is_admin(uuid), public.app_settings, public.profiles, public.deposits.

-- ============================================================
-- 1) PIÈCE D'IDENTITÉ : plus demandée pour retirer (TEMPORAIRE). Elle reste exigée pour le bonus de 200 %.
--    Pour la réactiver plus tard : remettre KYC_FOR_WITHDRAWALS à true dans src/lib/rules.ts et rejouer 004 + SQL-PARIS.
-- ============================================================
create or replace function public.withdraw_kyc_10000()
returns trigger language plpgsql set search_path = public as $$
begin
  new.extra_verification := false;
  if new.status = 'reviewing' then new.status := 'pending'; end if;
  return new;
end $$;

-- Le contrôle d'origine (SQL-PARIS) refuse un retrait de plus de 3 000 F sans pièce : on retire ces refus dans la fonction EN PLACE
-- (le reste de la fonction, notamment les retraits d'investissement, est conservé tel qu'il est dans votre base).
do $do$
declare d text; p text;
begin
  select pg_get_functiondef('public.withdrawal_before_insert()'::regprocedure) into d;
  p := d;
  p := replace(p, 'new.extra_verification := new.amount > 3000;', 'new.extra_verification := false;');
  p := replace(p, 'raise exception ''identity document required'';', 'null;');
  p := replace(p, 'raise exception ''approved identity required before any further withdrawal'';', 'null;');
  p := replace(p, 'raise exception ''approved identity required'';', 'null;');
  if p <> d then execute p; end if;
exception when undefined_function then
  raise notice 'withdrawal_before_insert() introuvable : rien à modifier.';
end $do$;

-- Retraits déjà en attente de pièce d'identité : ils passent en « En attente » (l'admin peut les traiter).
update public.withdrawals set extra_verification = false, status = 'pending'
where status = 'reviewing' and coalesce(extra_verification, false);

-- ============================================================
-- 2) BONUS 200 % sur le 1er dépôt (dès 3 000 F, pièce d'identité approuvée). Crédité sur le solde BONUS (non retirable directement).
-- ============================================================
create or replace function public.fg_welcome_bonus_200()
returns trigger language plpgsql security definer set search_path = public as $$
declare dep_amount numeric; verified boolean;
begin
  if new.kind is distinct from 'welcome' then return new; end if;
  select amount into dep_amount from public.deposits where id = new.source_id;
  select exists (select 1 from public.kyc_requests k where k.user_id = new.user_id and k.status = 'approved') into verified;
  if dep_amount is null or dep_amount < 3000 or not verified then
    -- Pas éligible : pas de bonus, et le droit au bonus n'est pas consommé.
    update public.profiles set welcome_bonus = false where id = new.user_id;
    return null;
  end if;
  new.amount := floor(dep_amount * 2);
  new.label := 'Bonus 1er dépôt (200 %)';
  return new;
end $$;

drop trigger if exists fg_welcome_bonus_15 on public.wallet_credits;
drop trigger if exists fg_welcome_bonus_200 on public.wallet_credits;
create trigger fg_welcome_bonus_200 before insert on public.wallet_credits
  for each row execute function public.fg_welcome_bonus_200();

-- ============================================================
-- 3) JAMAIS DEUX FOIS : un dépôt, un bonus ou une recharge ne peut être crédité qu'une seule fois.
-- ============================================================
do $do$
begin
  create unique index if not exists wallet_credits_une_seule_fois
    on public.wallet_credits (source_id, kind)
    where source_id is not null and kind in ('deposit', 'welcome', 'battery');
exception when others then
  raise notice 'Index anti-doublon non créé (des doublons existent déjà ?) : %', sqlerrm;
end $do$;

-- La même référence de transaction ne peut pas être envoyée deux fois (même joueur, ou référence longue d'un autre joueur).
create or replace function public.fg_deposit_no_duplicate()
returns trigger language plpgsql security definer set search_path = public as $$
declare r text := lower(trim(coalesce(new.reference, '')));
begin
  if length(r) >= 4 and exists (
    select 1 from public.deposits d
    where lower(trim(coalesce(d.reference, ''))) = r
      and d.status in ('pending', 'approved')
      and (d.user_id = new.user_id or length(r) >= 8)
  ) then
    raise exception 'duplicate reference';
  end if;
  return new;
end $$;
drop trigger if exists zy_deposit_no_duplicate on public.deposits;
create trigger zy_deposit_no_duplicate before insert on public.deposits
  for each row execute function public.fg_deposit_no_duplicate();

-- ============================================================
-- 4) ANNONCES : photos ET vidéos (mp4, webm, mov ; 50 Mo maximum).
-- ============================================================
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','video/x-m4v']
where id = 'broadcast-media';

-- ============================================================
-- 5) NOTIFICATION DE MISE À JOUR : photo + message réglés dans Administration → Annonces.
-- ============================================================
create or replace function public.get_update_notice()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value from public.app_settings where key = 'update_notice'), '{}'::jsonb);
$$;
revoke execute on function public.get_update_notice() from public;
grant execute on function public.get_update_notice() to anon, authenticated;

create or replace function public.admin_set_update_notice(_title text, _message text, _image_url text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  insert into public.app_settings (key, value)
  values ('update_notice', jsonb_build_object('title', left(coalesce(_title, ''), 120), 'message', left(coalesce(_message, ''), 600), 'image_url', nullif(coalesce(_image_url, ''), '')))
  on conflict (key) do update set value = excluded.value;
end $$;
revoke execute on function public.admin_set_update_notice(text, text, text) from public, anon;
grant execute on function public.admin_set_update_notice(text, text, text) to authenticated;

-- ============================================================
-- 6) « PETIT GROUPE » : tous les joueurs y sont ajoutés d'office, chacun peut en sortir.
--    Les administrateurs écrivent en ANONYME (message signé du nom du groupe, badge bleu) : leur identité n'apparaît nulle part côté joueurs.
-- ============================================================
create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,        -- vide pour un message d'administrateur
  author_name text not null,
  author_avatar text,
  is_admin boolean not null default false,
  body text not null check (length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists group_messages_created_idx on public.group_messages (created_at desc);

create table if not exists public.group_left (
  user_id uuid primary key references auth.users(id) on delete cascade,
  left_at timestamptz not null default now()
);

-- Qui a écrit un message d'administrateur : lisible par les administrateurs seulement.
create table if not exists public.group_admin_log (
  message_id uuid primary key references public.group_messages(id) on delete cascade,
  admin_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.group_messages enable row level security;
alter table public.group_left enable row level security;
alter table public.group_admin_log enable row level security;

drop policy if exists group_messages_members_read on public.group_messages;
create policy group_messages_members_read on public.group_messages for select to authenticated
  using (not exists (select 1 from public.group_left l where l.user_id = auth.uid()));
drop policy if exists group_messages_admin_delete on public.group_messages;
create policy group_messages_admin_delete on public.group_messages for delete to authenticated
  using (public.is_admin(auth.uid()));
drop policy if exists group_left_own_read on public.group_left;
create policy group_left_own_read on public.group_left for select to authenticated using (user_id = auth.uid());
drop policy if exists group_admin_log_admin_read on public.group_admin_log;
create policy group_admin_log_admin_read on public.group_admin_log for select to authenticated using (public.is_admin(auth.uid()));

revoke all on public.group_messages, public.group_left, public.group_admin_log from anon;
revoke insert, update on public.group_messages from authenticated;
grant select, delete on public.group_messages to authenticated;
grant select on public.group_left, public.group_admin_log to authenticated;

create or replace function public.group_status()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'left', exists (select 1 from public.group_left where user_id = auth.uid()),
    'members', (select count(*) from public.profiles p
                where not exists (select 1 from public.group_left l where l.user_id = p.id)
                  and coalesce(p.status, '') <> 'blocked'
                  and not public.is_admin(p.id)));
$$;

create or replace function public.group_post(_body text)
returns public.group_messages language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); b text := left(trim(coalesce(_body, '')), 1000); dn text; nm text; av text; m public.group_messages;
begin
  if me is null then raise exception 'not authenticated'; end if;
  if b = '' then raise exception 'empty message'; end if;
  if exists (select 1 from public.profiles where id = me and status = 'blocked') then raise exception 'blocked'; end if;
  if exists (select 1 from public.group_left where user_id = me) then raise exception 'not a member'; end if;

  if public.is_admin(me) then
    insert into public.group_messages (user_id, author_name, author_avatar, is_admin, body)
      values (null, 'Petit groupe', null, true, b) returning * into m;
    insert into public.group_admin_log (message_id, admin_id) values (m.id, me);
  else
    if exists (select 1 from public.group_messages where user_id = me and created_at > now() - interval '1 second') then raise exception 'too fast'; end if;
    select nullif(trim(display_name), ''), avatar_url into dn, av from public.profiles where id = me;
    nm := case when dn is null or dn like '%@%' or lower(dn) like '%petit groupe%' then 'Joueur' else left(dn, 40) end;
    insert into public.group_messages (user_id, author_name, author_avatar, is_admin, body)
      values (me, nm, av, false, b) returning * into m;
  end if;
  return m;
end $$;

create or replace function public.group_leave()
returns void language sql security definer set search_path = public as $$
  insert into public.group_left (user_id) values (auth.uid()) on conflict do nothing;
$$;
create or replace function public.group_join()
returns void language sql security definer set search_path = public as $$
  delete from public.group_left where user_id = auth.uid();
$$;

revoke execute on function public.group_status(), public.group_post(text), public.group_leave(), public.group_join() from public, anon;
grant execute on function public.group_status(), public.group_post(text), public.group_leave(), public.group_join() to authenticated;

-- Messages en direct (sans cela l'écran se met à jour toutes les 6 secondes).
do $do$
begin
  alter publication supabase_realtime add table public.group_messages;
exception when others then
  raise notice 'Messages en direct non activés (déjà actifs ?) : %', sqlerrm;
end $do$;
