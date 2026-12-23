-- À lancer avant de payer des retraits (lecture seule). « ecart » > 0 : le joueur retire plus que ce qu'il a reçu.
-- Un écart n'est pas une preuve de triche (il a pu gagner), mais chaque gros écart mérite une vérification.
select w.id, p.email, w.amount as demande, w.status, t.depots, t.credits_admin, t.deja_retire,
       w.amount + t.deja_retire - t.depots - t.credits_admin as ecart
from public.withdrawals w
join public.profiles p on p.id = w.user_id
cross join lateral (select
  coalesce((select sum(c.amount) from public.wallet_credits c where c.user_id = w.user_id and c.kind = 'deposit'), 0) as depots,
  coalesce((select sum(c.amount) from public.wallet_credits c where c.user_id = w.user_id and c.kind = 'admin' and c.amount > 0), 0) as credits_admin,
  coalesce((select sum(x.amount) from public.withdrawals x where x.user_id = w.user_id and x.status = 'approved'), 0) as deja_retire) t
where w.status in ('pending', 'reviewing')
order by ecart desc;
