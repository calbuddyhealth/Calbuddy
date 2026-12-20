-- One idle developmental cycle per five-minute UTC slot, never a separate specimen.
create table public.ari_shared_life_background (
  id smallint primary key check(id=1),
  enabled boolean not null default true,
  utc_day date not null default (now() at time zone 'UTC')::date,
  utc_month date not null default date_trunc('month',now() at time zone 'UTC')::date,
  day_attempts integer not null default 0 check(day_attempts between 0 and 288),
  month_attempts integer not null default 0 check(month_attempts between 0 and 9000),
  last_slot bigint not null default -1,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  last_success_tick bigint,
  total_cycles bigint not null default 0 check(total_cycles>=0),
  last_result text not null default 'waiting' check(last_result in ('waiting','reserved','completed','failed','busy','paused'))
);
insert into public.ari_shared_life_background(id) values(1);
alter table public.ari_shared_life_background enable row level security;
revoke all on public.ari_shared_life_background from public,anon,authenticated;
grant select,update on public.ari_shared_life_background to service_role;

create function public.ari_shared_background_toggle(p_enabled boolean)
returns boolean language sql security invoker set search_path='' as $$
  update public.ari_shared_life_background set enabled=p_enabled where id=1 and p_enabled is not null returning enabled;
$$;

-- Atomically reserve a slot and acquire the same lease used for foreground development.
-- No catch-up, no overlapping writes, no background compute during recent interaction.
create function public.ari_shared_background_claim(p_token uuid)
returns table(state jsonb,revision bigint,consumed bigint[],totals bigint[],slot bigint)
language plpgsql security invoker set search_path='' as $$
declare
  at_time timestamptz:=clock_timestamp();
  day_utc date:=(at_time at time zone 'UTC')::date;
  month_utc date:=date_trunc('month',at_time at time zone 'UTC')::date;
  slot_id bigint:=floor(extract(epoch from at_time)/300)::bigint;
  reserved bigint;
begin
  update public.ari_shared_life_background b set
    utc_day=day_utc,utc_month=month_utc,
    day_attempts=case when b.utc_day=day_utc then b.day_attempts+1 else 1 end,
    month_attempts=case when b.utc_month=month_utc then b.month_attempts+1 else 1 end,
    last_slot=slot_id,last_attempt_at=at_time,last_result='reserved'
  where b.id=1 and b.enabled and b.last_slot<slot_id
    and (b.utc_day<>day_utc or b.day_attempts<288)
    and (b.utc_month<>month_utc or b.month_attempts<9000)
    and exists(select 1 from public.ari_shared_life_state s cross join public.ari_shared_life_inputs i
      where s.id=1 and i.id=1 and s.next_at<=at_time and (s.lease_until is null or s.lease_until<at_time)
      and (i.last_activity is null or i.last_activity<=at_time-interval '90 seconds')
      and s.consumed=i.totals
      and coalesce(s.state#>>'{live,comm,trial}','0') in ('0','false')
      and coalesce(s.state#>>'{live,cx,s,16}','0')='0'
      and coalesce(s.state#>>'{live,cx,b,0}','0')='0')
  returning b.last_slot into reserved;
  if reserved is null then return; end if;
  return query update public.ari_shared_life_state s
    set lease_token=p_token,lease_until=clock_timestamp()+interval '30 seconds'
    from public.ari_shared_life_inputs i
    where s.id=1 and i.id=1 and s.next_at<=at_time
      and (s.lease_until is null or s.lease_until<at_time)
      and (i.last_activity is null or i.last_activity<=at_time-interval '90 seconds')
      and s.consumed=i.totals
    returning s.state,s.revision,s.consumed,i.totals,reserved;
  if not found then update public.ari_shared_life_background set last_result='busy' where id=1 and last_slot=reserved; end if;
end $$;

-- Commit state and lifetime accounting together. Turning the switch off prevents pending background commits.
create function public.ari_shared_background_commit(p_token uuid,p_slot bigint,p_revision bigint,p_state jsonb,p_public jsonb,p_consumed bigint[])
returns boolean language plpgsql security invoker set search_path='' as $$
declare allowed boolean;
begin
  select enabled and last_slot=p_slot and last_result='reserved' into allowed
  from public.ari_shared_life_background where id=1 for update;
  if not coalesce(allowed,false) then return false; end if;
  if not exists(select 1 from public.ari_shared_life_state s where s.id=1 and s.lease_token=p_token and s.revision=p_revision
    and (p_state->>'tick')::bigint=(s.state->>'tick')::bigint+1
    and (p_public->>'tick')::bigint=(p_state->>'tick')::bigint) then return false; end if;
  if not public.ari_shared_commit(p_token,p_revision,p_state,p_public,p_consumed) then return false; end if;
  update public.ari_shared_life_background set last_success_at=clock_timestamp(),last_success_tick=(p_state->>'tick')::bigint,
    total_cycles=total_cycles+1,last_result='completed' where id=1;
  return true;
end $$;
create function public.ari_shared_background_fail(p_slot bigint)
returns void language sql security invoker set search_path='' as $$
  update public.ari_shared_life_background set last_result=case when enabled then 'failed' else 'paused' end
  where id=1 and last_slot=p_slot and last_result='reserved';
$$;
revoke all on function public.ari_shared_background_toggle(boolean),public.ari_shared_background_claim(uuid),
public.ari_shared_background_commit(uuid,bigint,bigint,jsonb,jsonb,bigint[]),public.ari_shared_background_fail(bigint) from public,anon,authenticated;
grant execute on function public.ari_shared_background_toggle(boolean),public.ari_shared_background_claim(uuid),
public.ari_shared_background_commit(uuid,bigint,bigint,jsonb,jsonb,bigint[]),public.ari_shared_background_fail(bigint) to service_role;
