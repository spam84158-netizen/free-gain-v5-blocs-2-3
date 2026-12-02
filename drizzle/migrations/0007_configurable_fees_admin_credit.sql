-- 0007 — Frais configurables (pourcentage ou montant fixe), crédits administrateur traçables,
-- protection BASE DE DONNÉES contre les doubles crédits.
-- À exécuter UNE fois dans Supabase → SQL Editor, après les migrations 0000 à 0006.

-- 1. Frais configurables depuis l'administration (réglage « fees »). Valeurs par défaut = comportement actuel
--    (dépôt 15 %, retrait 20 % à partir de 3 000 F). mode = 'percent' | 'fixed'.
insert into public.app_settings (key, value) values ('fees',
  '{"deposit":{"mode":"percent","value":15},"withdraw":{"mode":"percent","value":20,"from":3000}}')
on conflict (key) do nothing;

create or replace function public.fee_apply(_amount integer, _cfg jsonb)
returns integer language sql immutable as $$
  select least(greatest(_amount - 1, 0), greatest(0, case when _cfg->>'mode' = 'fixed'
    then coalesce((_cfg->>'value')::numeric, 0)::integer
    else floor(_amount * coalesce((_cfg->>'value')::numeric, 0) / 100)::integer end))
$$;

create or replace function public.deposit_fee(_amount integer) returns integer language sql stable security definer set search_path = public as $$
  select public.fee_apply(_amount, coalesce((select value->'deposit' from public.app_settings where key = 'fees'), '{"mode":"percent","value":15}'::jsonb)) $$;

create or replace function public.withdraw_fee(_amount integer) returns integer language sql stable security definer set search_path = public as $$
  select case when _amount >= coalesce((select (value->'withdraw'->>'from')::integer from public.app_settings where key = 'fees'), 3000)
    then public.fee_apply(_amount, coalesce((select value->'withdraw' from public.app_settings where key = 'fees'), '{"mode":"percent","value":20}'::jsonb))
    else 0 end $$;

create or replace function public.admin_set_setting(_key text, _value jsonb)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _key not in ('games','limits','comments','telegram','notifications','animations','accounts','fees') then raise exception 'bad key'; end if;
  if _key = 'fees' then
    if coalesce(_value->'deposit'->>'mode','') not in ('percent','fixed') or coalesce(_value->'withdraw'->>'mode','') not in ('percent','fixed') then raise exception 'bad fee mode'; end if;
    if (_value->'deposit'->>'value')::numeric < 0 or (_value->'withdraw'->>'value')::numeric < 0 then raise exception 'bad fee value'; end if;
    if _value->'deposit'->>'mode' = 'percent' and (_value->'deposit'->>'value')::numeric > 50 then raise exception 'fee too high'; end if;
    if _value->'withdraw'->>'mode' = 'percent' and (_value->'withdraw'->>'value')::numeric > 50 then raise exception 'fee too high'; end if;
  end if;
  insert into public.app_settings (key, value, updated_at) values (_key, _value, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public.log_action('setting.update', jsonb_build_object('key', _key, 'value', _value));
end $$;

-- Le réglage « fees » doit être lisible par les joueurs connectés (affichage des frais avant paiement).
-- (La politique 0004 autorise déjà tout utilisateur connecté à lire les clés non publiques.)

-- 2. Crédits : qui a crédité, et empêcher un 2e crédit pour la même opération (dépôt/remboursement).
alter table public.wallet_credits add column if not exists source_id uuid, add column if not exists created_by uuid;
create unique index if not exists wallet_credits_source_once on public.wallet_credits (kind, source_id) where source_id is not null;

-- 3. admin_credit : montant borné, administrateur et e-mail du compte enregistrés dans l'historique.
create or replace function public.admin_credit(_user uuid, _amount integer, _label text)
returns void language plpgsql security definer set search_path = public
as $$
declare target text; actor text;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _amount = 0 or abs(_amount) > 5000000 then raise exception 'amount'; end if;
  select email into target from public.profiles where id = _user;
  if target is null and not exists (select 1 from public.profiles where id = _user) then raise exception 'unknown user'; end if;
  select email into actor from auth.users where id = auth.uid();
  insert into public.wallet_credits (user_id, amount, label, kind, created_by)
    values (_user, _amount, coalesce(nullif(_label, ''), 'Crédit administrateur'), 'admin', auth.uid());
  perform public.log_action('user.credit', jsonb_build_object('user', _user, 'email', target, 'amount', _amount, 'label', _label, 'admin_email', actor));
end $$;
revoke execute on function public.admin_credit(uuid, integer, text) from public, anon;
grant execute on function public.admin_credit(uuid, integer, text) to authenticated;

-- 4. admin_review : même logique qu'avant (une seule validation possible : pending -> approved),
--    mais chaque crédit porte maintenant source_id = id du dépôt/retrait, donc IMPOSSIBLE à doubler.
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
      insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by) values (r.user_id, r.net, 'Dépôt ' || r.method || ' (net de frais)', 'deposit', r.id, auth.uid());
      if r.amount >= 2000 and exists (select 1 from public.profiles where id = r.user_id and not welcome_bonus) then
        update public.profiles set welcome_bonus = true where id = r.user_id;
        insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by) values (r.user_id, 5000, 'Bonus 1er dépôt', 'welcome', r.id, auth.uid());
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
        insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by) values (r.user_id, r.amount, 'Retrait refusé (remboursement)', 'refund', r.id, auth.uid());
      end if;
    end if;
  else raise exception 'bad table'; end if;
  if not found then raise exception 'already reviewed'; end if;
  perform public.log_action(_table || case when _approve then '.approve' else '.reject' end, jsonb_build_object('id', _id));
end $$;
