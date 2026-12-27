alter table public.game_saves drop constraint if exists game_saves_direction_valid;
alter table public.game_saves drop constraint if exists game_saves_direction_check;
alter table public.game_saves add constraint game_saves_direction_check
  check (direction = any (array['up','up_right','right','down_right','down','down_left','left','up_left']));