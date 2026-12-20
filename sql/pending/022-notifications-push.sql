-- 022 — Notifications push (reçues même quand l'application est fermée).
-- À exécuter UNE fois dans Supabase → SQL Editor → Run. Peut être relancé sans risque.
-- Prérequis côté Cloudflare : secrets VAPID_PUBLIC_KEY et VAPID_PRIVATE_KEY (bash installer-identifiants.sh).
create table if not exists public.push_subscriptions (
  endpoint   text primary key,
  p256dh     text not null,
  auth       text not null,
  user_id    uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Accès réservé au serveur (clé de service) : aucune règle = aucun accès depuis l'application.
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

