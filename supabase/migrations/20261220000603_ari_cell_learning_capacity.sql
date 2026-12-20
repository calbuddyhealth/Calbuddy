-- Bound the six-character per-cell memory; keep existing ownership and saved rows.
alter table public.ari_life_organisms
  drop constraint ari_life_state_valid,
  add constraint ari_life_state_valid check (
    jsonb_typeof(state) = 'object' and octet_length(state::text) <= 32768
    and state ? 'version' and state ->> 'version' = '1'
    and state ? 'updatedAt' and jsonb_typeof(state -> 'updatedAt') = 'number'
  );

-- Once a cell-learning snapshot exists, a cached old client cannot erase it.
create function public.ari_life_guard_cell_learning()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  b jsonb := new.state #> '{live,body}';
  m jsonb := b -> 'cellMind';
  c text := m ->> 'c';
  n integer := length(replace(b ->> 'grid', 'A', ''));
begin
  if tg_op = 'UPDATE' then
    if old.state #> '{live,body,cellMind}' is not null and m is null then
      raise exception using errcode = '23514',
        message = 'Refresh ARI XP: this organism requires the current cell learning format';
    end if;
  end if;
  if m is not null then
    if jsonb_typeof(m) is distinct from 'object'
       or m ->> 'v' is distinct from '1'
       or b ->> 'scale' is distinct from '1'
       or coalesce(n, 0) not between 1 and 1000
       or jsonb_typeof(m -> 'c') is distinct from 'string'
       or coalesce(length(c), 0) <> n * 6
       or c !~ '^([A-Za-z0-9_-]{5}[A-Za-v])+$'
       or jsonb_typeof(m -> 't') is distinct from 'array' then
      raise exception using errcode = '23514', message = 'Invalid ARI cell learning snapshot';
    end if;
    if jsonb_array_length(m -> 't') <> 12 then
      raise exception using errcode = '23514', message = 'Invalid ARI cell learning metrics';
    end if;
    if exists (select 1 from jsonb_array_elements(m -> 't') as v(value)
               where jsonb_typeof(value) is distinct from 'number') then
      raise exception using errcode = '23514', message = 'Invalid ARI cell learning metrics';
    end if;
  end if;
  return new;
end
$$;
revoke all on function public.ari_life_guard_cell_learning() from public, anon, authenticated;
create trigger ari_life_guard_cell_learning before insert or update of state on public.ari_life_organisms
for each row execute function public.ari_life_guard_cell_learning();
