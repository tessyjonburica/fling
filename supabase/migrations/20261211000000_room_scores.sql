-- Fling: a running scoreboard per room.
--
-- Every finished round with a winner gives each winner one point (Shake
-- Battle: everyone on the winning team; Hot Potato: the last one standing).
-- Points live with the room and go when the room is deleted.
--
-- Access model (same as the rest of the schema)
--   * anon reads standings only through get_room_scores(code).
--   * only the host records a round, through a route handler that checks the
--     host secret and then calls record_round with the service role.
--   * each round has an id, so a retried request can't count it twice.

create table public.room_scores (
  room_id uuid not null references public.rooms (id) on delete cascade,
  player_id text not null check (char_length(player_id) between 1 and 64),
  player_name text not null check (char_length(player_name) between 1 and 40),
  points integer not null default 0 check (points >= 0),
  shake_wins integer not null default 0 check (shake_wins >= 0),
  potato_wins integer not null default 0 check (potato_wins >= 0),
  updated_at timestamptz not null default now(),
  primary key (room_id, player_id)
);

create table public.room_rounds (
  room_id uuid not null references public.rooms (id) on delete cascade,
  round_id uuid not null,
  game text not null check (game in ('shake', 'potato')),
  created_at timestamptz not null default now(),
  primary key (room_id, round_id)
);

alter table public.room_scores enable row level security;
alter table public.room_rounds enable row level security;
revoke all on public.room_scores from anon, authenticated;
revoke all on public.room_rounds from anon, authenticated;

-- Standings for a live room, best first.
create function public.get_room_scores(p_code text)
returns table (player_id text, player_name text, points integer, shake_wins integer, potato_wins integer)
language sql
stable
security definer
set search_path = ''
as $$
  select s.player_id, s.player_name, s.points, s.shake_wins, s.potato_wins
  from public.room_scores s
  join public.rooms r on r.id = s.room_id
  where r.code = upper(p_code) and r.expires_at > now()
  order by s.points desc, s.updated_at asc
  limit 100;
$$;
revoke all on function public.get_room_scores(text) from public;
grant execute on function public.get_room_scores(text) to anon, authenticated;

-- Host-only (service role): add one point to each winner of a round.
-- p_winners is a json array of {"id": "...", "name": "..."}.
-- Returns false when the round was already recorded.
create function public.record_round(p_room_id uuid, p_round_id uuid, p_game text, p_winners jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.room_rounds (room_id, round_id, game)
  values (p_room_id, p_round_id, p_game)
  on conflict do nothing;
  if not found then
    return false;
  end if;

  insert into public.room_scores as s (room_id, player_id, player_name, points, shake_wins, potato_wins)
  select p_room_id, w.id, w.name, 1,
         case when p_game = 'shake' then 1 else 0 end,
         case when p_game = 'potato' then 1 else 0 end
  from (
    select distinct on (w->>'id') w->>'id' as id, w->>'name' as name
    from jsonb_array_elements(p_winners) w
  ) w
  on conflict (room_id, player_id) do update set
    player_name = excluded.player_name,
    points = s.points + 1,
    shake_wins = s.shake_wins + excluded.shake_wins,
    potato_wins = s.potato_wins + excluded.potato_wins,
    updated_at = now();
  return true;
end;
$$;
revoke all on function public.record_round(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.record_round(uuid, uuid, text, jsonb) to service_role;
