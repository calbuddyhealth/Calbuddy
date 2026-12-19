-- Preserve newer language snapshots against cached 16-sign clients. No row rewrite or quota change.
create function public.ari_life_guard_language_snapshot()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  evidence text := new.state #>> '{live,comm,e}';
  lexicon text := new.state #>> '{live,semi,l}';
begin
  if tg_op = 'UPDATE' then
    if old.state #>> '{live,comm,e}' is not null and evidence is null then
      raise exception using errcode = '23514',
        message = 'Refresh ARI XP: this organism requires the current language format';
    end if;
  end if;
  if evidence is not null then
    if jsonb_typeof(new.state #> '{live,comm,e}') is distinct from 'string'
       or length(evidence) <> 600 or evidence !~ '^[A-Za-z0-9_-]+$'
       or jsonb_typeof(new.state #> '{live,semi,l}') is distinct from 'string'
       or coalesce(length(lexicon),0)>8500 or length(lexicon)%17<>0
       or lexicon !~ '^[A-Za-z0-9_-]*$' then
      raise exception using errcode = '23514', message = 'Invalid ARI language snapshot';
    end if;
  end if;
  return new;
end
$$;
revoke all on function public.ari_life_guard_language_snapshot() from public, anon, authenticated;
create trigger ari_life_guard_language_snapshot before insert or update of state on public.ari_life_organisms
for each row execute function public.ari_life_guard_language_snapshot();
