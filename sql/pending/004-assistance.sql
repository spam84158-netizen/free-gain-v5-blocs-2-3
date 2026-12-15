-- 004 — Assistance : tickets, messages (IA, joueur, agent), relais humain, agents anonymes.
-- À exécuter après 003. Peut être relancé sans risque. Aucune donnée supprimée.
-- Le joueur ne voit jamais l'identité de l'agent : seul le pseudo (« Agent : Marc ») est stocké dans les lignes
-- qu'il peut lire. Le lien ticket → compte agent est dans support_assignments, réservé à l'équipe.

-- 1. Agents : pseudo public + activation. Aucun droit financier n'est lié à cette table.
create table if not exists public.support_agents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 30),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.support_agents enable row level security;

create or replace function public.is_support()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or exists (select 1 from public.support_agents a where a.user_id = auth.uid() and a.enabled);
$$;
grant execute on function public.is_support() to authenticated;

drop policy if exists support_agents_staff_read on public.support_agents;
create policy support_agents_staff_read on public.support_agents for select to authenticated using (public.is_support());

-- 2. Tickets et messages
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null default '',
  status text not null default 'ai' check (status in ('ai', 'waiting', 'assigned', 'closed')),
  agent_name text,
  human_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_tickets_user_idx on public.support_tickets (user_id, updated_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets (status, updated_at desc);

create table if not exists public.support_messages (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender text not null check (sender in ('user', 'ai', 'agent', 'system')),
  agent_name text,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists support_messages_ticket_idx on public.support_messages (ticket_id, id);

create table if not exists public.support_assignments (
  ticket_id uuid primary key references public.support_tickets(id) on delete cascade,
  agent_id uuid not null references auth.users(id) on delete cascade,
  taken_at timestamptz not null default now()
);

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
alter table public.support_assignments enable row level security;

grant select on public.support_tickets, public.support_messages to authenticated;
grant select on public.support_agents, public.support_assignments to authenticated;

drop policy if exists support_tickets_read on public.support_tickets;
create policy support_tickets_read on public.support_tickets for select to authenticated
  using (user_id = auth.uid() or public.is_support());
drop policy if exists support_messages_read on public.support_messages;
create policy support_messages_read on public.support_messages for select to authenticated
  using (exists (select 1 from public.support_tickets t where t.id = ticket_id and (t.user_id = auth.uid() or public.is_support())));
drop policy if exists support_assignments_staff on public.support_assignments;
create policy support_assignments_staff on public.support_assignments for select to authenticated using (public.is_support());
-- Aucune politique d'écriture : toutes les écritures passent par les fonctions ci-dessous.

-- 3. Fonctions du joueur
create or replace function public.support_open_ticket(_subject text)
returns uuid language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id into tid from public.support_tickets where user_id = auth.uid() and status <> 'closed' order by updated_at desc limit 1;
  if tid is not null then return tid; end if;
  insert into public.support_tickets (user_id, subject) values (auth.uid(), left(coalesce(_subject, ''), 120)) returning id into tid;
  return tid;
end $$;

-- Message du joueur, ou réponse de l'IA écrite par le serveur pour le compte du joueur (sender 'ai' / 'system').
create or replace function public.support_post(_ticket uuid, _sender text, _body text)
returns bigint language plpgsql security definer set search_path = public as $$
declare mid bigint; st text;
begin
  if _sender not in ('user', 'ai', 'system') then raise exception 'bad_sender'; end if;
  select status into st from public.support_tickets where id = _ticket and user_id = auth.uid();
  if st is null then raise exception 'ticket_not_found'; end if;
  if st = 'closed' then raise exception 'ticket_closed'; end if;
  if _sender = 'ai' and st <> 'ai' then raise exception 'ai_disabled'; end if;
  insert into public.support_messages (ticket_id, sender, body) values (_ticket, _sender, left(_body, 4000)) returning id into mid;
  update public.support_tickets set updated_at = now(),
    subject = case when subject = '' and _sender = 'user' then left(_body, 120) else subject end
  where id = _ticket;
  return mid;
end $$;

create or replace function public.support_request_human(_ticket uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.support_tickets; p jsonb; last_q text;
begin
  select * into t from public.support_tickets where id = _ticket and user_id = auth.uid();
  if t.id is null then raise exception 'ticket_not_found'; end if;
  if t.status = 'ai' then
    update public.support_tickets set status = 'waiting', human_requested_at = now(), updated_at = now() where id = _ticket;
    insert into public.support_messages (ticket_id, sender, body) values (_ticket, 'system', 'Demande transmise à l''équipe. En attente d''un agent...');
  end if;
  select to_jsonb(pr) into p from public.profiles pr where pr.id = auth.uid();
  select body into last_q from public.support_messages where ticket_id = _ticket and sender = 'user' order by id desc limit 1;
  return jsonb_build_object(
    'already', t.status <> 'ai',
    'name', coalesce(p->>'display_name', 'Joueur'),
    'phone', coalesce(p->>'phone', p->>'phone_number', ''),
    'question', coalesce(last_q, t.subject, ''));
end $$;

-- 4. Fonctions de l'équipe (agents et administrateurs)
create or replace function public.support_queue()
returns table (id uuid, status text, subject text, agent_name text, mine boolean, player_name text, player_phone text, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_support() then raise exception 'forbidden'; end if;
  return query
    select t.id, t.status, t.subject, t.agent_name, coalesce(a.agent_id = auth.uid(), false),
           coalesce(to_jsonb(pr)->>'display_name', 'Joueur'),
           coalesce(to_jsonb(pr)->>'phone', to_jsonb(pr)->>'phone_number', ''),
           t.created_at, t.updated_at
    from public.support_tickets t
    left join public.support_assignments a on a.ticket_id = t.id
    left join public.profiles pr on pr.id = t.user_id
    where t.status in ('waiting', 'assigned') or t.updated_at > now() - interval '2 days'
    order by (t.status = 'waiting') desc, t.updated_at desc
    limit 200;
end $$;

create or replace function public.support_take(_ticket uuid)
returns text language plpgsql security definer set search_path = public as $$
declare pseudo text; st text;
begin
  if not public.is_support() then raise exception 'forbidden'; end if;
  select display_name into pseudo from public.support_agents where user_id = auth.uid();
  pseudo := coalesce(pseudo, 'Support');
  select status into st from public.support_tickets where id = _ticket for update;
  if st is null then raise exception 'ticket_not_found'; end if;
  if st = 'closed' then raise exception 'ticket_closed'; end if;
  if st = 'assigned' and not exists (select 1 from public.support_assignments where ticket_id = _ticket and agent_id = auth.uid()) then
    raise exception 'already_taken';
  end if;
  insert into public.support_assignments (ticket_id, agent_id) values (_ticket, auth.uid())
    on conflict (ticket_id) do update set agent_id = excluded.agent_id, taken_at = now();
  if st <> 'assigned' then
    update public.support_tickets set status = 'assigned', agent_name = pseudo, updated_at = now() where id = _ticket;
    insert into public.support_messages (ticket_id, sender, agent_name, body) values (_ticket, 'system', pseudo, 'Agent : ' || pseudo || ' a rejoint la conversation.');
  end if;
  return pseudo;
end $$;

create or replace function public.support_agent_reply(_ticket uuid, _body text)
returns bigint language plpgsql security definer set search_path = public as $$
declare mid bigint; pseudo text;
begin
  if not public.is_support() then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.support_assignments where ticket_id = _ticket and agent_id = auth.uid()) then raise exception 'not_assigned'; end if;
  select agent_name into pseudo from public.support_tickets where id = _ticket and status = 'assigned';
  if pseudo is null then raise exception 'ticket_closed'; end if;
  insert into public.support_messages (ticket_id, sender, agent_name, body) values (_ticket, 'agent', pseudo, left(_body, 4000)) returning id into mid;
  update public.support_tickets set updated_at = now() where id = _ticket;
  return mid;
end $$;

create or replace function public.support_close(_ticket uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_support() or exists (select 1 from public.support_tickets where id = _ticket and user_id = auth.uid())) then raise exception 'forbidden'; end if;
  update public.support_tickets set status = 'closed', updated_at = now() where id = _ticket and status <> 'closed';
  if found then insert into public.support_messages (ticket_id, sender, body) values (_ticket, 'system', 'Conversation terminée.'); end if;
end $$;

-- 5. Administration des agents (réservé aux administrateurs). Le rôle agent ne donne aucun accès financier :
--    is_admin() reste inchangé et protège toujours dépôts, retraits, crédits et réglages.
create or replace function public.admin_list_agents()
returns table (user_id uuid, display_name text, enabled boolean, email text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query select a.user_id, a.display_name, a.enabled, pr.email::text from public.support_agents a left join public.profiles pr on pr.id = a.user_id order by a.created_at;
end $$;

create or replace function public.admin_set_agent(_email text, _display_name text, _enabled boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select id into uid from public.profiles where lower(email) = lower(trim(_email)) limit 1;
  if uid is null then raise exception 'user_not_found'; end if;
  insert into public.support_agents (user_id, display_name, enabled) values (uid, trim(_display_name), _enabled)
    on conflict (user_id) do update set display_name = excluded.display_name, enabled = excluded.enabled;
  -- Rôle « agent » dans user_roles si l'énumération le connaît (script 003).
  begin
    if _enabled then
      execute 'insert into public.user_roles (user_id, role) select $1, ''agent'' where not exists (select 1 from public.user_roles where user_id = $1 and role::text = ''agent'')' using uid;
    else
      execute 'delete from public.user_roles where user_id = $1 and role::text = ''agent''' using uid;
    end if;
  exception when others then raise notice 'user_roles non mis à jour : %', sqlerrm; end;
  begin
    perform public.log_action('support.agent', jsonb_build_object('user', uid, 'name', _display_name, 'enabled', _enabled));
  exception when others then null; end;
  return uid;
end $$;

revoke execute on function public.support_open_ticket(text), public.support_post(uuid, text, text), public.support_request_human(uuid),
  public.support_queue(), public.support_take(uuid), public.support_agent_reply(uuid, text), public.support_close(uuid),
  public.admin_list_agents(), public.admin_set_agent(text, text, boolean) from public, anon;
grant execute on function public.support_open_ticket(text), public.support_post(uuid, text, text), public.support_request_human(uuid),
  public.support_queue(), public.support_take(uuid), public.support_agent_reply(uuid, text), public.support_close(uuid),
  public.admin_list_agents(), public.admin_set_agent(text, text, boolean) to authenticated;
