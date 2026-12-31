alter table public.character_states
  add column if not exists appearance jsonb not null
  default '{"gender":"male","race":"human","skinTone":"olive","hairStyle":"short_01","hairColor":"dark_brown","facialHair":"short_beard","facialHairColor":"dark_brown"}'::jsonb;

alter table public.character_states
  drop constraint if exists character_states_appearance_shape_check;

alter table public.character_states
  add constraint character_states_appearance_shape_check
  check (
    jsonb_typeof(appearance) = 'object'
    and appearance ?& array['gender','race','skinTone','hairStyle','hairColor','facialHair','facialHairColor']
    and appearance->>'gender' in ('male','female')
    and appearance->>'race' = 'human'
  );
