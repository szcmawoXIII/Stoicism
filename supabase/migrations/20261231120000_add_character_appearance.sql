alter table public.character_states
  add column if not exists appearance jsonb;

alter table public.character_states
  drop constraint if exists character_states_appearance_shape_check;

alter table public.character_states
  add constraint character_states_appearance_shape_check
  check (
    appearance is null
    or (
      jsonb_typeof(appearance) = 'object'
      and appearance ?& array['gender','race','skinTone','hairStyle','hairColor','facialHair','facialHairColor']
      and appearance->>'gender' in ('male','female')
      and appearance->>'race' = 'human'
    )
  );
