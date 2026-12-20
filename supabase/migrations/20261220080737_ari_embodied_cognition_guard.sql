-- Revision 14: preserve bounded embodied feedback state in addition to genetics and ecology.
-- Legacy snapshots remain valid until upgraded; cached older tabs cannot downgrade either field.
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
  genes jsonb := b -> 'genetics';
  gene_code text := genes ->> 'c';
  eco jsonb := new.state #> '{live,eco}';
  embodied jsonb := new.state #> '{live,cx,b}';
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
begin
  if tg_op = 'UPDATE' then
    if old.state #> '{live,cx,b}' is not null and embodied is null then
      raise exception using errcode = '23514', message = 'Refresh ARI XP: embodied cognition state is required';
    end if;
    if (old.state #> '{live,body,genetics}' is not null or old.state #> '{live,eco}' is not null)
       and (genes is null or eco is null) then
      raise exception using errcode = '23514', message = 'Refresh ARI XP: genetic and ecology state is required';
    end if;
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
  if genes is not null or eco is not null then
    if jsonb_typeof(genes) is distinct from 'object'
       or genes ->> 'v' is distinct from '1'
       or v is distinct from '3'
       or coalesce(n, 0) not between 1 and 1000
       or jsonb_typeof(genes -> 'c') is distinct from 'string'
       or length(gene_code) <> (n * 4 + 5) / 6
       or gene_code !~ '^[A-Za-z0-9_-]+$'
       or (n % 3 = 1 and (strpos(alphabet, right(gene_code, 1)) - 1) % 4 <> 0)
       or (n % 3 = 2 and (strpos(alphabet, right(gene_code, 1)) - 1) % 16 <> 0)
       or jsonb_typeof(genes -> 't') is distinct from 'array'
       or jsonb_typeof(eco) is distinct from 'string'
       or (new.state #>> '{live,eco}') !~ '^[A-Za-z0-9_-]{4}$' then
      raise exception using errcode = '23514', message = 'Invalid ARI genetic or ecology snapshot';
    end if;
    if jsonb_array_length(genes -> 't') <> 4 or exists (
      select 1 from jsonb_array_elements(genes -> 't') as metric(value)
      where case when jsonb_typeof(value) = 'number' then
        (value::text)::numeric not between 0 and 10000000 or trunc((value::text)::numeric) <> (value::text)::numeric
        else true end
    ) then
      raise exception using errcode = '23514', message = 'Invalid ARI genetic metrics';
    end if;
    if (genes #>> '{t,1}')::numeric > (genes #>> '{t,0}')::numeric or
       (genes #>> '{t,2}')::numeric > (genes #>> '{t,0}')::numeric then
      raise exception using errcode = '23514', message = 'Invalid ARI inheritance counters';
    end if;
  end if;
  if embodied is not null then
    if jsonb_typeof(embodied) is distinct from 'array' or genes is null or eco is null then
      raise exception using errcode = '23514', message = 'Invalid ARI embodied cognition snapshot';
    end if;
    if jsonb_array_length(embodied) <> 10 or exists (
      select 1 from jsonb_array_elements(embodied) with ordinality as metric(value,idx)
      where case when jsonb_typeof(value) = 'number' then
        trunc((value::text)::numeric) <> (value::text)::numeric
        or (value::text)::numeric < case when idx = 10 then -100 else 0 end
        or (value::text)::numeric > case when idx = 1 then 3 when idx = 2 then 1 when idx between 3 and 6 then 10000000 else 100 end
        else true end
    ) then
      raise exception using errcode = '23514', message = 'Invalid ARI embodied cognition metrics';
    end if;
  end if;
  return new;
end
$$;
revoke all on function public.ari_life_guard_collective() from public, anon, authenticated;
