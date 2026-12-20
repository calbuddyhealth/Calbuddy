-- Extend existing monotonic shared counters without resetting the founder.
-- The first ten offsets and callers remain backward-compatible.
alter table public.ari_shared_life_state drop constraint ari_shared_life_state_consumed_check;
alter table public.ari_shared_life_inputs drop constraint ari_shared_life_inputs_totals_check;
update public.ari_shared_life_state set consumed=consumed || array[0,0,0]::bigint[] where cardinality(consumed)=10;
update public.ari_shared_life_inputs set totals=totals || array[0,0,0]::bigint[] where cardinality(totals)=10;
alter table public.ari_shared_life_state alter column consumed set default array[0,0,0,0,0,0,0,0,0,0,0,0,0]::bigint[], add constraint ari_shared_life_state_consumed_check check(cardinality(consumed)=13);
alter table public.ari_shared_life_inputs alter column totals set default array[0,0,0,0,0,0,0,0,0,0,0,0,0]::bigint[], add constraint ari_shared_life_inputs_totals_check check(cardinality(totals)=13);

create or replace function public.ari_shared_commit(p_token uuid,p_revision bigint,p_state jsonb,p_public jsonb,p_consumed bigint[])
returns boolean language sql security invoker set search_path='' as $$
  with committed as (update public.ari_shared_life_state s set state=p_state,public_state=p_public,
    consumed=case when cardinality(p_consumed)=10 then p_consumed || s.consumed[11:13] else p_consumed end,revision=revision+1,
    lease_token=null,lease_until=null,next_at=clock_timestamp()+interval '15 seconds'
    where id=1 and lease_token=p_token and revision=p_revision and lease_until>clock_timestamp()
      and cardinality(p_consumed) in (10,13) returning 1)
  select exists(select 1 from committed);
$$;

-- Same authentication and cooldown as ordinary interaction. Stale proposals
-- still preserve the ordinary conversation workload, but cannot vote.
create function public.ari_shared_submit_cognition(p_user uuid,p_kind integer,p_goal integer,p_tick bigint)
returns boolean language plpgsql security invoker set search_path='' as $$
declare current_tick bigint;
begin
  if p_user is null or p_kind is null or p_kind not in (5,6) or p_goal is null or p_goal not between 1 and 3 or p_tick is null or p_tick<0 then return false; end if;
  if not public.ari_shared_submit(p_user,p_kind) then return false; end if;
  select (state->>'tick')::bigint into current_tick from public.ari_shared_life_state where id=1;
  if current_tick is not null and p_tick<=current_tick and current_tick-p_tick<=8 then
    update public.ari_shared_life_inputs set totals[10+p_goal]=totals[10+p_goal]+1 where id=1;
  end if;
  return true;
end;
$$;
revoke all on function public.ari_shared_submit_cognition(uuid,integer,integer,bigint) from public,anon,authenticated;
grant execute on function public.ari_shared_submit_cognition(uuid,integer,integer,bigint) to service_role;
