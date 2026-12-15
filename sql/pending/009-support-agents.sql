-- 009 — Assistance client : conversations, messages, agents humains.
-- À exécuter UNE fois dans Supabase → SQL Editor → Run (après 001 à 008). Peut être relancé sans risque.
-- Prérequis : fonction public.is_admin(uuid) et table public.profiles (déjà en place).
--
-- Pour AJOUTER UN AGENT (après exécution) : connectez-vous une fois avec son e-mail sur le site, puis lancez :
--   select public.admin_add_agent('email-de-l-agent@exemple.com', 'Awa');
-- Pour retirer un agent :  delete from public.support_agents where first_name = 'Awa';
-- Un agent n'a AUCUN droit administrateur : il ne voit que les conversations d'assistance.

create table if not exists public.support_agents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 40),
  is_online boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  player_name text,
  subject text,
  status text not null default 'ai' check (status in ('ai','waiting','active','closed')),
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
  sender text not null check (sender in ('user','ai','agent','system')),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists support_messages_ticket_idx on public.support_messages (ticket_id, id);

create or replace function public.is_agent(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.support_agents where user_id = _uid)
$$;

alter table public.support_agents enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists support_agents_read on public.support_agents;
create policy support_agents_read on public.support_agents for select to authenticated
  using (public.is_agent(auth.uid()) or public.is_admin(auth.uid()));
drop policy if exists support_agents_admin on public.support_agents;
create policy support_agents_admin on public.support_agents for all to authenticated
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

-- Joueur : ouvrir (ou reprendre) une conversation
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

-- Joueur : écrire (message du joueur ou réponse de l'assistant IA)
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

-- Joueur : « Parler à un agent »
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

-- Agent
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

-- Administrateur : nommer un agent à partir de son e-mail
create or replace function public.admin_add_agent(_email text, _first_name text)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  select id into u from auth.users where lower(email) = lower(trim(_email));
  if u is null then raise exception 'aucun compte avec cet e-mail : l''agent doit d''abord se connecter une fois'; end if;
  insert into public.support_agents (user_id, first_name) values (u, trim(_first_name))
  on conflict (user_id) do update set first_name = excluded.first_name;
end $$;

revoke all on function public.support_start(text), public.support_post(uuid, text, text), public.support_escalate(uuid),
  public.support_close_mine(uuid), public.agent_set_online(boolean), public.agent_claim(uuid), public.agent_reply(uuid, text),
  public.agent_transfer(uuid, uuid), public.agent_close(uuid), public.admin_add_agent(text, text) from public, anon;
grant execute on function public.support_start(text), public.support_post(uuid, text, text), public.support_escalate(uuid),
  public.support_close_mine(uuid), public.agent_set_online(boolean), public.agent_claim(uuid), public.agent_reply(uuid, text),
  public.agent_transfer(uuid, uuid), public.agent_close(uuid), public.admin_add_agent(text, text) to authenticated;
