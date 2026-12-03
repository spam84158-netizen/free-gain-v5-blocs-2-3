-- v10 — Admin : modifier la mise et la cote d'un coupon encore en cours.
-- À exécuter une fois dans Supabase (SQL Editor). Peut être relancé sans risque.
create or replace function public.admin_edit_bet(_id text, _stake integer, _odd numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if _stake < 100 or _odd < 1 then raise exception 'invalid values'; end if;
  update public.bets set stake = _stake, odd = round(_odd, 2) where id = _id and status = 'open';
  if not found then raise exception 'bet not open'; end if;
  perform public.log_action('bet.edited', jsonb_build_object('bet', _id, 'stake', _stake, 'odd', _odd));
end $$;
revoke execute on function public.admin_edit_bet(text, integer, numeric) from public, anon;
grant execute on function public.admin_edit_bet(text, integer, numeric) to authenticated;
