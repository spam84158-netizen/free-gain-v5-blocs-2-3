create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  kind text not null
    check (kind in ('announcement','notification','message')),
  title text not null
    check (length(trim(title)) between 1 and 120),
  body text not null
    check (length(trim(body)) between 1 and 3000),
  image_url text,
  link_url text,
  link_label text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '72 hours')
);

create index if not exists broadcasts_expiry_idx
on public.broadcasts(expires_at);

create table if not exists public.broadcast_reads (
  broadcast_id uuid not null
    references public.broadcasts(id) on delete cascade,
  user_id uuid not null
    references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (broadcast_id,user_id)
);

alter table public.broadcasts enable row level security;
alter table public.broadcast_reads enable row level security;

drop policy if exists broadcasts_active_read on public.broadcasts;

create policy broadcasts_active_read on public.broadcasts
for select to authenticated
using (expires_at > now());

drop policy if exists broadcasts_admin_insert on public.broadcasts;

create policy broadcasts_admin_insert on public.broadcasts
for insert to authenticated
with check (
  created_by = auth.uid()
  and public.is_admin(auth.uid())
);

drop policy if exists broadcasts_admin_delete on public.broadcasts;

create policy broadcasts_admin_delete on public.broadcasts
for delete to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists broadcast_reads_own_select on public.broadcast_reads;

create policy broadcast_reads_own_select on public.broadcast_reads
for select to authenticated
using (user_id = auth.uid());

drop policy if exists broadcast_reads_own_insert on public.broadcast_reads;

create policy broadcast_reads_own_insert on public.broadcast_reads
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.broadcasts b
    where b.id = broadcast_id
      and b.expires_at > now()
  )
);

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'broadcast-media',
  'broadcast-media',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp','image/gif']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists broadcast_media_public_read on storage.objects;

create policy broadcast_media_public_read on storage.objects
for select to public
using (bucket_id = 'broadcast-media');

drop policy if exists broadcast_media_admin_insert on storage.objects;

create policy broadcast_media_admin_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'broadcast-media'
  and public.is_admin(auth.uid())
);

drop policy if exists broadcast_media_admin_delete on storage.objects;

create policy broadcast_media_admin_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'broadcast-media'
  and public.is_admin(auth.uid())
);

grant select, insert, delete
on public.broadcasts to authenticated;

grant select, insert
on public.broadcast_reads to authenticated;
