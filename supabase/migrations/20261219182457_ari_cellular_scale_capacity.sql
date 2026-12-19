-- Expand bounded account snapshots for 1,000 stable cell identities.
-- Existing rows, ownership policies, grants, and identities are unchanged.
alter table public.ari_life_organisms
  drop constraint ari_life_state_valid,
  add constraint ari_life_state_valid check (
    jsonb_typeof(state) = 'object' and octet_length(state::text) <= 24576
    and state ? 'version' and state ->> 'version' = '1'
    and state ? 'updatedAt' and jsonb_typeof(state -> 'updatedAt') = 'number'
  );

-- Legacy cached clients are unable to interpret expanded snapshots. Reject downgrade
-- writes rather than permitting them to replace a migrated account body.
create function public.ari_life_guard_scale_snapshot()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  b jsonb := new.state #> '{live,body}';
  grid text;
  n integer;
begin
  if tg_op = 'UPDATE' then
    if old.state #>> '{live,body,scale}' = '1'
       and b ->> 'scale' is distinct from '1' then
      raise exception using errcode = '23514',
        message = 'Refresh ARI XP: this organism requires the current capacity format';
    end if;
  end if;
  if b ->> 'scale' = '1' then
    grid := b ->> 'grid';
    n := length(replace(grid, 'A', ''));
    if jsonb_typeof(b -> 'grid') is distinct from 'string'
       or coalesce(length(grid), 0) not in (441, 1000)
       or grid !~ '^[AI-Za-v]+$'
       or coalesce(n, 0) not between 1 and 1000
       or coalesce(b ->> 'limit', '') not in ('100','250','500','1000')
       or coalesce(length(b #>> '{mech,p}'), 0) <> n * 4
       or coalesce(length(b #>> '{mech,e}'), 0) <> n
       or coalesce(length(b #>> '{org,c}'), 0) <> n * 5
       or coalesce(b #>> '{mech,v}', '') <> '1'
       or coalesce(b #>> '{org,v}', '') <> '1'
    then
      raise exception using errcode = '23514', message = 'Invalid ARI capacity snapshot';
    end if;
  end if;
  return new;
end
$$;
revoke all on function public.ari_life_guard_scale_snapshot() from public, anon, authenticated;
create trigger ari_life_guard_scale_snapshot
before insert or update of state on public.ari_life_organisms
for each row execute function public.ari_life_guard_scale_snapshot();
