-- 018 — Corrige « Action impossible : cette demande a déjà été traitée » à l'acceptation d'un dépôt ou d'un retrait.
-- Cause : le déclencheur du bonus 1er dépôt (005) annule l'ajout du bonus quand le joueur n'est pas vérifié ; l'ancienne
-- fonction admin_review lisait alors « rien n'a été modifié » et annulait TOUTE l'acceptation. Ici, seul le premier
-- changement de statut décide si la demande était déjà traitée.
-- À exécuter UNE fois dans Supabase → SQL Editor → Run (après 017). Relançable sans risque.
create or replace function public.admin_review(_table text, _id uuid, _approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;

  if _table = 'kyc' then
    update public.kyc_requests set status = case when _approve then 'approved' else 'rejected' end, reviewed_at = now()
    where id = _id and status = 'pending';
    get diagnostics n = row_count;

  elsif _table = 'deposit' then
    update public.deposits set status = case when _approve then 'approved' else 'rejected' end, reviewed_at = now()
    where id = _id and status = 'pending' returning * into r;
    get diagnostics n = row_count;
    if n = 1 and _approve then
      if r.purpose = 'invest' and r.net >= 500 then
        insert into public.investments (user_id, amount, duration_days) values (r.user_id, least(r.net, 500000), r.duration_days);
        if r.net > 500000 then
          insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by)
            values (r.user_id, r.net - 500000, 'Dépôt ' || r.method, 'deposit', r.id, auth.uid());
        end if;
      elsif r.purpose = 'battery' then
        insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by)
          values (r.user_id, r.net, 'Recharge batterie ' || r.method, 'battery', r.id, auth.uid());
      else
        insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by)
          values (r.user_id, r.net, 'Dépôt ' || r.method, 'deposit', r.id, auth.uid());
        -- Bonus 1er dépôt : le montant réel (15 %) et l'éligibilité sont décidés par le déclencheur 005.
        if r.amount >= 2000 and exists (select 1 from public.profiles where id = r.user_id and not welcome_bonus) then
          update public.profiles set welcome_bonus = true where id = r.user_id;
          insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by)
            values (r.user_id, 5000, 'Bonus 1er dépôt', 'welcome', r.id, auth.uid());
        end if;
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
    get diagnostics n = row_count;
    if n = 1 and not _approve then
      if r.source = 'investment' then
        update public.investments set withdrawn = greatest(0, withdrawn - r.amount) where id = r.investment_id;
      else
        insert into public.wallet_credits (user_id, amount, label, kind, source_id, created_by)
          values (r.user_id, r.amount, 'Retrait refusé (remboursement)', 'refund', r.id, auth.uid());
      end if;
    end if;

  else raise exception 'bad table'; end if;

  if n = 0 then raise exception 'already reviewed'; end if;
  begin
    perform public.log_action(_table || case when _approve then '.approve' else '.reject' end, jsonb_build_object('id', _id));
  exception when others then null;
  end;
end $$;
revoke execute on function public.admin_review(text, uuid, boolean) from public, anon;
grant execute on function public.admin_review(text, uuid, boolean) to authenticated;
