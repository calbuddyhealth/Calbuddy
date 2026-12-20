-- Three more compact characters per occupied cell. Existing rows remain intact.
alter table public.ari_life_organisms
  drop constraint ari_life_state_valid,
  add constraint ari_life_state_valid check (
    jsonb_typeof(state) = 'object' and octet_length(state::text) <= 36864
    and state ? 'version' and state ->> 'version' = '1'
    and state ? 'updatedAt' and jsonb_typeof(state -> 'updatedAt') = 'number'
  );

-- Prevent cached pre-network clients from erasing learned collective memory.
create function public.ari_life_guard_collective()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  b jsonb := new.state #> '{live,body}';
  m jsonb := b -> 'collective';
  c text := m ->> 'c';
  n integer := length(replace(b ->> 'grid', 'A', ''));
begin
  if tg_op = 'UPDATE' then
    if old.state #> '{live,body,collective}' is not null and m is null then
      raise exception using errcode = '23514',
        message = 'Refresh ARI XP: this organism requires the collective memory format';
    end if;
  end if;
  if m is not null then
    if jsonb_typeof(m) is distinct from 'object'
       or m ->> 'v' is distinct from '1'
       or b ->> 'scale' is distinct from '1'
       or b -> 'cellMind' is null
       or coalesce(n, 0) not between 1 and 1000
       or jsonb_typeof(m -> 'c') is distinct from 'string'
       or coalesce(length(c), 0) <> n * 3
       or c !~ '^[A-Za-z0-9_-]+$'
       or jsonb_typeof(m -> 't') is distinct from 'array' then
      raise exception using errcode = '23514', message = 'Invalid ARI collective memory snapshot';
    end if;
    if jsonb_array_length(m -> 't') <> 10 or exists
       (select 1 from jsonb_array_elements(m -> 't') as v(value)
        where jsonb_typeof(value) is distinct from 'number') then
      raise exception using errcode = '23514', message = 'Invalid ARI collective metrics';
    end if;
  end if;
  return new;
end
$$;
revoke all on function public.ari_life_guard_collective() from public, anon, authenticated;
create trigger ari_life_guard_collective before insert or update of state on public.ari_life_organisms
for each row execute function public.ari_life_guard_collective();
