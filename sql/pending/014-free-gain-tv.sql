-- 014 — FREE GAIN TV : catalogue des diffusions officielles (YouTube) intégrées au site.
-- À exécuter UNE fois dans Supabase → SQL Editor → Run. Peut être relancé sans risque.
-- Prérequis déjà en place : fonction public.is_admin(uuid).
-- Rien n'est supprimé ni modifié dans les tables existantes. Aucune donnée fictive n'est insérée.

create table if not exists public.tv_streams (
  id uuid primary key default gen_random_uuid(),
  video_id text not null unique check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text check (title is null or char_length(title) <= 200),
  home_name text check (home_name is null or char_length(home_name) <= 80),
  away_name text check (away_name is null or char_length(away_name) <= 80),
  home_logo text check (home_logo is null or home_logo ~ '^https://'),
  away_logo text check (away_logo is null or away_logo ~ '^https://'),
  poster_url text check (poster_url is null or poster_url ~ '^https://'),
  competition text check (competition is null or char_length(competition) <= 80),
  channel_title text check (channel_title is null or char_length(channel_title) <= 120),
  status text not null default 'upcoming' check (status in ('upcoming','live','finished')),
  starts_at timestamptz,
  score_home int check (score_home is null or score_home between 0 and 99),
  score_away int check (score_away is null or score_away between 0 and 99),
  is_active boolean not null default true,
  replay_allowed boolean not null default false,
  embeddable boolean,                       -- résultat de la vérification (null = pas encore vérifié)
  origin text not null default 'admin' check (origin in ('admin','auto')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tv_streams_status_idx on public.tv_streams (status, starts_at);

alter table public.tv_streams enable row level security;

-- Lecture publique des seules diffusions activées et non refusées à l'intégration.
drop policy if exists tv_streams_public_read on public.tv_streams;
create policy tv_streams_public_read on public.tv_streams for select to anon, authenticated
  using (is_active and embeddable is not false);

-- L'administrateur voit et gère tout (ajout, modification, activation, suppression).
drop policy if exists tv_streams_admin_all on public.tv_streams;
create policy tv_streams_admin_all on public.tv_streams for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create or replace function public.tv_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists tv_streams_touch on public.tv_streams;
create trigger tv_streams_touch before update on public.tv_streams for each row execute function public.tv_touch();

-- Réglages de la recherche automatique (chaînes officielles à surveiller). Ligne vide au départ.
insert into public.app_settings (key, value)
values ('tv_config', '{"channels": []}'::jsonb)
on conflict (key) do nothing;
