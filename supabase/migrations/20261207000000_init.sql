-- Fling: rooms + photo wall.
--
-- Access model
--   * anon never reads `rooms` directly. A phone that knows a code looks the
--     room up through get_room(code), so codes can't be enumerated.
--   * anon may insert wall photos (and upload to the `wall` bucket) only into a
--     room that exists and hasn't expired. No anon updates or deletes.
--   * host-only actions go through Next.js route handlers with the service
--     role key, authorised by a per-room host secret (stored hashed here).

create extension if not exists pgcrypto;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (code ~ '^[A-HJ-NP-Z]{4}$'), -- no O / I, no digits
  mode text not null default 'lobby' check (mode in ('lobby', 'wall', 'shake', 'potato')),
  host_secret_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index rooms_expires_at_idx on public.rooms (expires_at);

create table public.wall_photos (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  player_name text not null check (char_length(player_name) between 1 and 40),
  storage_path text not null,
  caption text check (caption is null or char_length(caption) <= 140),
  created_at timestamptz not null default now()
);
create index wall_photos_room_idx on public.wall_photos (room_id, created_at);

alter table public.rooms enable row level security;
alter table public.wall_photos enable row level security;

revoke all on public.rooms from anon, authenticated;
revoke all on public.wall_photos from anon, authenticated;
grant insert on public.wall_photos to anon, authenticated;

-- Is this room id real and still open? Security definer so RLS policies can
-- ask without granting anon read access to `rooms`.
create function public.room_is_live(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.rooms r where r.id = p_room_id and r.expires_at > now()
  );
$$;
revoke all on function public.room_is_live(uuid) from public;
grant execute on function public.room_is_live(uuid) to anon, authenticated;

-- Look up a live room by its code.
create function public.get_room(p_code text)
returns table (id uuid, code text, mode text, expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.code, r.mode, r.expires_at
  from public.rooms r
  where r.code = upper(p_code) and r.expires_at > now();
$$;
revoke all on function public.get_room(text) from public;
grant execute on function public.get_room(text) to anon, authenticated;

-- Photos for a live room, oldest first (used by late-joining screens).
create function public.list_wall_photos(p_code text)
returns setof public.wall_photos
language sql
stable
security definer
set search_path = ''
as $$
  select p.*
  from public.wall_photos p
  join public.rooms r on r.id = p.room_id
  where r.code = upper(p_code) and r.expires_at > now()
  order by p.created_at;
$$;
revoke all on function public.list_wall_photos(text) from public;
grant execute on function public.list_wall_photos(text) to anon, authenticated;

create policy "anon can add photos to live rooms"
  on public.wall_photos for insert
  to anon, authenticated
  with check (public.room_is_live(room_id));

-- Storage: public-read bucket, uploads land at `{room_id}/{photo_id}.jpg`.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wall', 'wall', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "anon can upload wall photos to live rooms"
  on storage.objects for insert
  to anon, authenticated
  with check (
    bucket_id = 'wall'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.room_is_live(((storage.foldername(name))[1])::uuid)
  );
