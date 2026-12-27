create table if not exists public.online_players (
  telegram_id bigint primary key,
  username text not null,
  map_id text not null default 'desert' check (map_id = 'desert'),
  x double precision not null,
  y double precision not null,
  direction text not null default 'down'
    check (direction in ('up','up_right','right','down_right','down','down_left','left','up_left')),
  last_seen timestamptz not null default now()
);
create index if not exists online_players_last_seen_idx on public.online_players (last_seen desc);
alter table public.online_players enable row level security;
revoke all on table public.online_players from anon, authenticated;
