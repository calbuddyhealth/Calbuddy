-- Revision 12 retains five characters per occupied cell and adds ten bounded aggregate efficiency counters.
-- Accept earlier formats during migration, but never permit an old cached tab to downgrade saved learning.
create or replace function public.ari_life_guard_collective()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  b jsonb := new.state #> '{live,body}';
  m jsonb := b -> 'collective';
  c text := m ->> 'c';
  v text := m ->> 'v';
  n integer := length(replace(b ->> 'grid', 'A', ''));
  width integer := case when v in ('2', '3') then 5 else 3 end;
  metric_count integer := case when v = '3' then 24 when v = '2' then 14 else 10 end;
begin
  if tg_op = 'UPDATE' then
    if old.state #> '{live,body,collective}' is not null and m is null then
      raise exception using errcode = '23514',
        message = 'Refresh ARI XP: this organism requires collective memory';
    end if;
    if (old.state #>> '{live,body,collective,v}' = '2' and coalesce(v, '') not in ('2','3'))
       or (old.state #>> '{live,body,collective,v}' = '3' and v is distinct from '3') then
      raise exception using errcode = '23514',
        message = 'Refresh ARI XP: this organism requires high-precision collective memory';
    end if;
  end if;
  if m is not null then
    if jsonb_typeof(m) is distinct from 'object'
       or coalesce(v, '') not in ('1', '2', '3')
       or b ->> 'scale' is distinct from '1'
       or b -> 'cellMind' is null
       or coalesce(n, 0) not between 1 and 1000
       or jsonb_typeof(m -> 'c') is distinct from 'string'
       or coalesce(length(c), 0) <> n * width
       or c !~ '^[A-Za-z0-9_-]+$'
       or jsonb_typeof(m -> 't') is distinct from 'array' then
      raise exception using errcode = '23514', message = 'Invalid ARI collective memory snapshot';
    end if;
    if jsonb_array_length(m -> 't') <> metric_count or exists
       (select 1 from jsonb_array_elements(m -> 't') as metric(value)
        where jsonb_typeof(value) is distinct from 'number') then
      raise exception using errcode = '23514', message = 'Invalid ARI collective metrics';
    end if;
  end if;
  return new;
end
$$;
revoke all on function public.ari_life_guard_collective() from public, anon, authenticated;
