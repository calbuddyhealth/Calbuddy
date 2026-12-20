-- Human response windows are suspended by the runtime; offline physiology and local cognition still run.
create or replace function public.ari_shared_background_claim(p_token uuid)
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
      and s.consumed=i.totals )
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

