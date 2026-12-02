-- ── Codes promo ───────────────────────────────────────────────────────────────
create table if not exists public.promo_codes (
  id           uuid primary key default gen_random_uuid(),
  code         text unique not null,
  kind         text not null check (kind in ('bonus','cashback','freespin','partner')),
  amount       numeric not null default 500,
  max_uses     int,                    -- null = illimité
  uses         int not null default 0,
  expires_at   timestamptz,
  min_deposit  numeric not null default 0,
  active       boolean not null default true,
  partner_id   uuid references auth.users(id),
  created_at   timestamptz default now()
);

-- ── Utilisations de codes promo ───────────────────────────────────────────────
create table if not exists public.promo_uses (
  id         uuid primary key default gen_random_uuid(),
  promo_id   uuid references public.promo_codes(id) on delete cascade,
  user_id    uuid references auth.users(id),
  used_at    timestamptz default now(),
  unique(promo_id, user_id)   -- un seul usage par code et par utilisateur
);

-- ── Partenaires ───────────────────────────────────────────────────────────────
create table if not exists public.partners (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  contact_email text,
  commission    numeric not null default 10,  -- % des dépôts de leurs filleuls
  total_earned  numeric not null default 0,
  active        boolean not null default true,
  user_id       uuid references auth.users(id), -- compte partenaire
  created_at    timestamptz default now()
);

-- ── RLS : seuls les admins peuvent lire/écrire les codes promo ────────────────
alter table public.promo_codes enable row level security;
create policy "admin_all_promo" on public.promo_codes for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
-- Les utilisateurs peuvent lire les codes actifs (pour validation)
create policy "users_read_active_promo" on public.promo_codes for select using (active = true);

alter table public.promo_uses enable row level security;
create policy "admin_all_promo_uses" on public.promo_uses for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "users_own_promo_uses" on public.promo_uses for select using (user_id = auth.uid());
create policy "users_insert_promo_uses" on public.promo_uses for insert with check (user_id = auth.uid());

alter table public.partners enable row level security;
create policy "admin_all_partners" on public.partners for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
