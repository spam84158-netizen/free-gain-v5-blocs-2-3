-- 017 — Correctifs administration, bannissement, e-mails des déposants, annonces en temps réel, pays étrangers.
-- À exécuter UNE fois dans Supabase → SQL Editor → Run (après 016). Peut être relancé sans risque. Aucune donnée supprimée.
-- Prérequis : public.is_admin(uuid), public.profiles (colonnes email, status), public.withdrawals, public.deposits.

-- 1. « Marquer payé » / « Examiner » : fonction réécrite, simple et lisible.
--    pending -> reviewing ; approved -> paid. Toute autre transition est refusée avec un message clair.
create or replace function public.admin_withdrawal_status(_id uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
declare cur text;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _status not in ('reviewing', 'paid') then raise exception 'statut invalide : %', _status; end if;
  select status into cur from public.withdrawals where id = _id for update;
  if cur is null then raise exception 'retrait introuvable'; end if;
  if not ((cur = 'pending' and _status = 'reviewing') or (cur = 'approved' and _status = 'paid')) then
    raise exception 'transition impossible : % vers %', cur, _status;
  end if;
  update public.withdrawals set status = _status, reviewed_at = coalesce(reviewed_at, now()) where id = _id;
  begin
    perform public.log_action('withdrawal.' || _status, jsonb_build_object('id', _id));
  exception when others then null; -- le journal ne doit jamais bloquer le paiement
  end;
end $$;
revoke execute on function public.admin_withdrawal_status(uuid, text) from public, anon;
grant execute on function public.admin_withdrawal_status(uuid, text) to authenticated;

-- 1 bis. Le statut « paid » doit être accepté par la table des retraits.
do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.withdrawals'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.withdrawals drop constraint %I', c.conname);
  end loop;
  alter table public.withdrawals add constraint withdrawals_status_check
    check (status in ('pending','reviewing','approved','paid','rejected')) not valid;
end $$;

-- 2. E-mail des utilisateurs visible par l'administrateur (dépôts, retraits, notifications).
create or replace function public.admin_user_emails()
returns table (id uuid, email text) language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query select u.id, u.email::text from auth.users u;
end $$;
revoke execute on function public.admin_user_emails() from public, anon;
grant execute on function public.admin_user_emails() to authenticated;

-- Les profils sans e-mail sont complétés une fois.
update public.profiles p set email = u.email
from auth.users u where u.id = p.id and (p.email is null or p.email = '') and u.email is not null;

-- 3. Compte banni (profiles.status = 'blocked') : plus aucun dépôt ni retrait, même hors de l'application.
create or replace function public.fg_block_banned()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and exists (select 1 from public.profiles where id = auth.uid() and status in ('blocked','banned')) then
    raise exception 'account_banned';
  end if;
  return new;
end $$;
drop trigger if exists aa_block_banned_deposits on public.deposits;
create trigger aa_block_banned_deposits before insert on public.deposits for each row execute function public.fg_block_banned();
drop trigger if exists aa_block_banned_withdrawals on public.withdrawals;
create trigger aa_block_banned_withdrawals before insert on public.withdrawals for each row execute function public.fg_block_banned();

-- 4. Numéros de plusieurs pays (+221, +223, +226…) : on retire toute contrainte qui imposait 10 chiffres sur « account ».
do $$
declare c record; t text;
begin
  foreach t in array array['deposits','withdrawals'] loop
    for c in select conname from pg_constraint
             where conrelid = ('public.' || t)::regclass and contype = 'c'
               and pg_get_constraintdef(oid) ilike '%account%'
    loop
      execute format('alter table public.%I drop constraint %I', t, c.conname);
    end loop;
  end loop;
end $$;

-- 5. Annonces en temps réel (016) : la table doit être publiée pour que les joueurs reçoivent les annonces sans recharger.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'broadcasts') then
    alter publication supabase_realtime add table public.broadcasts;
  end if;
end $$;
