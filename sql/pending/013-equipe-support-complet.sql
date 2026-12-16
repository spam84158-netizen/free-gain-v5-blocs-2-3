-- ============================================================================
-- 013 — ÉQUIPE D'ASSISTANCE COMPLÈTE (remplace et complète 009)
-- ----------------------------------------------------------------------------
-- À exécuter UNE fois : Supabase → SQL Editor → coller TOUT → Run.
-- Peut être relancé sans risque : « create if not exists », « create or replace »,
-- aucune donnée de joueur, aucun solde, aucune clé, aucun secret n'est touché ou supprimé.
--
-- CE QUE ÇA FAIT
--  1. Crée (si elles manquent) les tables d'assistance : agents, conversations, messages.
--  2. Chaque membre du personnel reçoit un NOM AU HASARD (alias) : c'est le seul nom que
--     le joueur voit. Son e-mail et son vrai prénom ne sont jamais montrés au joueur.
--  3. L'administrateur peut nommer n'importe qui avec son e-mail (onglet « Équipe » de /admin),
--     MÊME si la personne ne s'est pas encore connectée : elle devient agent automatiquement
--     à sa première connexion.
--  4. Ajoute tout de suite les 4 e-mails demandés (en bas de ce script).
--
-- À LA FIN, le script affiche un tableau (les agents). Un message vert
-- « Success. No rows returned » n'est PAS une erreur : ça veut dire « tout est passé ».
-- Si un message ROUGE commence par ERROR, copiez-le-moi tel quel.
-- ============================================================================

-- ---------- 1. Tables ------------------------------------------------------
create table if not exists public.support_agents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null,
  is_online boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  player_name text,
  subject text,
  status text not null default 'ai',
  agent_id uuid references auth.users(id) on delete set null,
  agent_name text,
  escalated_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create index if not exists support_tickets_user_idx on public.support_tickets (user_id, created_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets (status, escalated_at);

create table if not exists public.support_messages (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists support_messages_ticket_idx on public.support_messages (ticket_id, id);

-- E-mails nommés avant leur première connexion (ils deviennent agents à l'inscription).
create table if not exists public.support_agent_invites (
  email text primary key,
  first_name text not null,
  created_at timestamptz not null default now()
);

-- Anciennes bases : on enlève les anciennes limites de texte/valeurs qui pourraient bloquer
-- d'anciennes lignes (« new row … violates check constraint »), sans toucher aux données.
do $$
declare c record;
begin
  for c in
    select conrelid::regclass as tbl, conname
    from pg_constraint
    where contype = 'c'
      and conrelid in ('public.support_agents'::regclass, 'public.support_tickets'::regclass, 'public.support_messages'::regclass)
  loop
    begin
      execute format('alter table %s drop constraint %I', c.tbl, c.conname);
    exception when others then null;
    end;
  end loop;
end $$;

-- Mêmes règles, mais seulement pour les NOUVELLES lignes (not valid = les anciennes ne bloquent jamais).
do $$
begin
  begin alter table public.support_tickets add constraint support_tickets_status_chk check (status in ('ai','waiting','active','closed')) not valid; exception when others then null; end;
  begin alter table public.support_messages add constraint support_messages_sender_chk check (sender in ('user','ai','agent','system')) not valid; exception when others then null; end;
  begin alter table public.support_messages add constraint support_messages_body_chk check (char_length(body) between 1 and 4000) not valid; exception when others then null; end;
  begin alter table public.support_agents add constraint support_agents_name_chk check (char_length(first_name) between 1 and 40) not valid; exception when others then null; end;
end $$;

-- ---------- 2. Nom au hasard ----------------------------------------------
create or replace function public.fg_random_alias()
returns text language plpgsql volatile set search_path = public as $$
declare
  names text[] := array['Koffi','Aïcha','Moussa','Fatou','Yao','Awa','Ibrahim','Mariam','Kader','Nadia','Serge','Aminata',
    'Didier','Rokia','Estelle','Ousmane','Ange','Brice','Salif','Edwige','Hervé','Binta','Yannick','Carine','Dramane',
    'Prisca','Landry','Gisèle','Souleymane','Tatiana','Boubacar','Flora','Armel','Kady','Ismaël','Nelly','Cédric',
    'Adjoua','Kouassi','Mamadou','Séraphine','Lazare','Fanta','Rodrigue','Maïmouna','Eliane','Gildas','Josiane','Idriss','Océane'];
  n text; tries int := 0;
begin
  loop
    n := names[1 + floor(random() * array_length(names, 1))::int];
    tries := tries + 1;
    if tries > 12 then n := n || (10 + floor(random() * 90))::int::text; end if;
    exit when tries > 200 or (
      not exists (select 1 from public.support_agents where lower(first_name) = lower(n))
      and not exists (select 1 from public.support_agent_invites where lower(first_name) = lower(n))
    );
  end loop;
  return n;
end $$;

-- ---------- 3. Droits d'accès (RLS) ---------------------------------------
create or replace function public.is_agent(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.support_agents where user_id = _uid)
$$;

alter table public.support_agents enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
alter table public.support_agent_invites enable row level security;

drop policy if exists support_agents_read on public.support_agents;
create policy support_agents_read on public.support_agents for select to authenticated
  using (public.is_agent(auth.uid()) or public.is_admin(auth.uid()));
drop policy if exists support_agents_admin on public.support_agents;
create policy support_agents_admin on public.support_agents for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

drop policy if exists support_agent_invites_admin on public.support_agent_invites;
create policy support_agent_invites_admin on public.support_agent_invites for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- Aucune écriture directe sur tickets/messages : tout passe par les fonctions ci-dessous.
drop policy if exists support_tickets_read on public.support_tickets;
create policy support_tickets_read on public.support_tickets for select to authenticated
  using (user_id = auth.uid()
         or (public.is_agent(auth.uid()) and (status = 'waiting' or agent_id = auth.uid()))
         or public.is_admin(auth.uid()));
drop policy if exists support_messages_read on public.support_messages;
create policy support_messages_read on public.support_messages for select to authenticated
  using (exists (select 1 from public.support_tickets t where t.id = ticket_id));

-- ---------- 4. Joueur ------------------------------------------------------
create or replace function public.support_start(_subject text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); tid uuid; pname text;
begin
  if uid is null then raise exception 'connexion requise'; end if;
  select id into tid from public.support_tickets where user_id = uid and status <> 'closed' order by created_at desc limit 1;
  if tid is not null then return tid; end if;
  select coalesce(nullif(trim(display_name), ''), split_part(email, '@', 1), 'Joueur') into pname from public.profiles where id = uid;
  insert into public.support_tickets (user_id, player_name, subject)
  values (uid, coalesce(pname, 'Joueur'), left(nullif(trim(coalesce(_subject, '')), ''), 120)) returning id into tid;
  return tid;
end $$;

create or replace function public.support_post(_ticket uuid, _body text, _sender text default 'user')
returns void language plpgsql security definer set search_path = public as $$
declare t public.support_tickets;
begin
  select * into t from public.support_tickets where id = _ticket and user_id = auth.uid();
  if not found then raise exception 'conversation introuvable'; end if;
  if t.status = 'closed' then raise exception 'conversation terminée'; end if;
  if _sender not in ('user','ai') then raise exception 'expéditeur invalide'; end if;
  if _sender = 'ai' and t.status <> 'ai' then return; end if;
  insert into public.support_messages (ticket_id, sender, body) values (_ticket, _sender, left(trim(_body), 4000));
  update public.support_tickets set last_message_at = now(),
    subject = coalesce(subject, case when _sender = 'user' then left(trim(_body), 120) end) where id = _ticket;
end $$;

create or replace function public.support_escalate(_ticket uuid)
returns void language plpgsql security definer set search_path = public as $$
declare t public.support_tickets;
begin
  select * into t from public.support_tickets where id = _ticket and user_id = auth.uid() for update;
  if not found then raise exception 'conversation introuvable'; end if;
  if t.status <> 'ai' then return; end if;
  update public.support_tickets set status = 'waiting', escalated_at = now(), last_message_at = now() where id = _ticket;
  insert into public.support_messages (ticket_id, sender, body) values (_ticket, 'system', 'Votre demande a été transmise à l''équipe. Un agent va vous répondre ici.');
end $$;

create or replace function public.support_close_mine(_ticket uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.support_tickets set status = 'closed', closed_at = now() where id = _ticket and user_id = auth.uid() and status <> 'closed';
end $$;

-- ---------- 5. Agent (le joueur ne voit que l'alias) -----------------------
create or replace function public.agent_set_online(_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_agent(auth.uid()) then raise exception 'réservé aux agents'; end if;
  update public.support_agents set is_online = _on where user_id = auth.uid();
end $$;

create or replace function public.agent_claim(_ticket uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me public.support_agents;
begin
  select * into me from public.support_agents where user_id = auth.uid();
  if not found then raise exception 'réservé aux agents'; end if;
  update public.support_tickets set status = 'active', agent_id = me.user_id, agent_name = me.first_name, last_message_at = now()
    where id = _ticket and status = 'waiting';
  if not found then raise exception 'déjà pris en charge'; end if;
  insert into public.support_messages (ticket_id, sender, body) values (_ticket, 'system', me.first_name || ' a rejoint la conversation.');
end $$;

create or replace function public.agent_reply(_ticket uuid, _body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.support_tickets where id = _ticket and agent_id = auth.uid() and status = 'active') then
    raise exception 'conversation non attribuée';
  end if;
  insert into public.support_messages (ticket_id, sender, body) values (_ticket, 'agent', left(trim(_body), 4000));
  update public.support_tickets set last_message_at = now() where id = _ticket;
end $$;

create or replace function public.agent_transfer(_ticket uuid, _to uuid)
returns void language plpgsql security definer set search_path = public as $$
declare tgt public.support_agents;
begin
  select * into tgt from public.support_agents where user_id = _to;
  if not found then raise exception 'agent introuvable'; end if;
  update public.support_tickets set agent_id = tgt.user_id, agent_name = tgt.first_name, last_message_at = now()
    where id = _ticket and agent_id = auth.uid() and status = 'active';
  if not found then raise exception 'conversation non attribuée'; end if;
  insert into public.support_messages (ticket_id, sender, body) values (_ticket, 'system', 'Votre conversation est transférée à ' || tgt.first_name || '.');
end $$;

create or replace function public.agent_close(_ticket uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.support_tickets set status = 'closed', closed_at = now()
    where id = _ticket and status = 'active' and (agent_id = auth.uid() or public.is_admin(auth.uid()));
  if not found then raise exception 'conversation non attribuée'; end if;
  insert into public.support_messages (ticket_id, sender, body) values (_ticket, 'system', 'La conversation est terminée. Merci de nous avoir contactés.');
end $$;

-- ---------- 6. Administrateur : nommer / retirer / renommer par e-mail -----
-- (on supprime d'abord l'ancienne version de ces 3 fonctions : leur forme change)
drop function if exists public.admin_add_agent(text, text);
drop function if exists public.admin_list_agents();
drop function if exists public.admin_remove_agent(text);
drop function if exists public.admin_reroll_agent(text);

-- Nomme quelqu'un agent. _first_name vide/null = nom au hasard.
-- Retourne 'agent' (compte déjà existant, actif tout de suite) ou 'invite' (actif à sa 1re connexion).
create or replace function public.admin_add_agent(_email text, _first_name text default null)
returns text language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(_email, ''))); u uuid; given text := nullif(trim(coalesce(_first_name, '')), ''); al text;
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if e = '' or position('@' in e) < 2 then raise exception 'e-mail invalide'; end if;
  select id into u from auth.users where lower(email) = e order by created_at limit 1;
  if u is not null then
    select first_name into al from public.support_agents where user_id = u;
    al := coalesce(given, al, (select first_name from public.support_agent_invites where email = e), public.fg_random_alias());
    insert into public.support_agents (user_id, first_name) values (u, left(al, 40))
      on conflict (user_id) do update set first_name = excluded.first_name;
    delete from public.support_agent_invites where email = e;
    return 'agent';
  end if;
  al := coalesce(given, (select first_name from public.support_agent_invites where email = e), public.fg_random_alias());
  insert into public.support_agent_invites (email, first_name) values (e, left(al, 40))
    on conflict (email) do update set first_name = excluded.first_name;
  return 'invite';
end $$;

-- Liste (admin seulement) : seul endroit où l'e-mail et l'alias sont vus ensemble.
create or replace function public.admin_list_agents()
returns table (user_id uuid, email text, agent_alias text, is_online boolean, pending boolean, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
    select a.user_id, u.email::text, a.first_name, a.is_online, false, a.created_at
      from public.support_agents a left join auth.users u on u.id = a.user_id
    union all
    select null::uuid, i.email, i.first_name, false, true, i.created_at
      from public.support_agent_invites i
    order by 6 desc;
end $$;

-- Retire un agent (ses conversations en cours repassent « en attente » pour un autre agent).
create or replace function public.admin_remove_agent(_email text)
returns void language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(_email, ''))); u uuid;
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  select id into u from auth.users where lower(email) = e order by created_at limit 1;
  if u is not null then
    update public.support_tickets set status = 'waiting', agent_id = null, agent_name = null, escalated_at = coalesce(escalated_at, now())
      where agent_id = u and status = 'active';
    delete from public.support_agents where user_id = u;
  end if;
  delete from public.support_agent_invites where email = e;
end $$;

-- Donne un nouveau nom au hasard à un agent.
create or replace function public.admin_reroll_agent(_email text)
returns text language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(_email, ''))); u uuid; al text := public.fg_random_alias();
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  select id into u from auth.users where lower(email) = e order by created_at limit 1;
  if u is not null and exists (select 1 from public.support_agents where user_id = u) then
    update public.support_agents set first_name = al where user_id = u;
  elsif exists (select 1 from public.support_agent_invites where email = e) then
    update public.support_agent_invites set first_name = al where email = e;
  else
    raise exception 'agent introuvable';
  end if;
  return al;
end $$;

-- ---------- 7. Première connexion d'un e-mail nommé → devient agent --------
-- Ne peut jamais bloquer une inscription : toute erreur est ignorée.
create or replace function public.fg_claim_agent_invite()
returns trigger language plpgsql security definer set search_path = public as $$
declare a text;
begin
  begin
    if new.email is not null then
      select first_name into a from public.support_agent_invites where email = lower(trim(new.email));
      if found then
        insert into public.support_agents (user_id, first_name) values (new.id, a) on conflict (user_id) do nothing;
        delete from public.support_agent_invites where email = lower(trim(new.email));
      end if;
    end if;
  exception when others then null;
  end;
  return new;
end $$;

drop trigger if exists fg_claim_agent_invite_trg on auth.users;
create trigger fg_claim_agent_invite_trg
  after insert or update of email on auth.users
  for each row execute function public.fg_claim_agent_invite();

-- ---------- 8. Permissions des fonctions -----------------------------------
revoke all on function public.support_start(text), public.support_post(uuid, text, text), public.support_escalate(uuid),
  public.support_close_mine(uuid), public.agent_set_online(boolean), public.agent_claim(uuid), public.agent_reply(uuid, text),
  public.agent_transfer(uuid, uuid), public.agent_close(uuid), public.admin_add_agent(text, text), public.admin_list_agents(),
  public.admin_remove_agent(text), public.admin_reroll_agent(text) from public, anon;
grant execute on function public.support_start(text), public.support_post(uuid, text, text), public.support_escalate(uuid),
  public.support_close_mine(uuid), public.agent_set_online(boolean), public.agent_claim(uuid), public.agent_reply(uuid, text),
  public.agent_transfer(uuid, uuid), public.agent_close(uuid), public.admin_add_agent(text, text), public.admin_list_agents(),
  public.admin_remove_agent(text), public.admin_reroll_agent(text) to authenticated;
revoke all on function public.fg_random_alias(), public.fg_claim_agent_invite() from public, anon, authenticated;

-- ---------- 9. Les 4 personnes à nommer maintenant -------------------------
-- (nom au hasard pour chacune ; relancer le script ne change PAS un nom déjà donné)
select public.admin_add_agent(x, null) as resultat, x as email
from unnest(array[
  'agnissanadouwilfried866@gmail.com',
  'mael91420@gmail.com',
  'spam84158@gmail.com',
  'rahimleonardo145@gmail.com'
]) as x;

-- ---------- 10. Vérification : le tableau ci-dessous doit lister les 4 e-mails
-- « pending = true » : la personne n'a pas encore ouvert de compte (elle sera agent dès sa 1re connexion).
select email, agent_alias as nom_affiche_aux_joueurs, pending as en_attente_de_connexion, is_online
from public.admin_list_agents();
