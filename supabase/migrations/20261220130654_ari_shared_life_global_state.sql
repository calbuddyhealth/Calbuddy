-- The global organism is server-authoritative. Legacy account snapshots stay private and intact.
create table public.ari_shared_life_state (
  id smallint primary key check (id=1),
  state jsonb not null check (jsonb_typeof(state)='object' and octet_length(state::text)<=65536 and state->>'version'='1'),
  public_state jsonb not null check (jsonb_typeof(public_state)='object' and octet_length(public_state::text)<=65536),
  revision bigint not null default 0 check(revision>=0),
  consumed bigint[] not null default array[0,0,0,0,0,0,0,0,0,0]::bigint[] check(cardinality(consumed)=10),
  lease_token uuid, lease_until timestamptz, next_at timestamptz not null default now()
);
create table public.ari_shared_life_inputs (
  id smallint primary key check(id=1),
  totals bigint[] not null default array[0,0,0,0,0,0,0,0,0,0]::bigint[] check(cardinality(totals)=10),
  last_activity timestamptz
);
insert into public.ari_shared_life_inputs(id) values (1);
create table public.ari_shared_life_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  next_at timestamptz not null
);
alter table public.ari_shared_life_state enable row level security;
alter table public.ari_shared_life_inputs enable row level security;
alter table public.ari_shared_life_limits enable row level security;
revoke all on public.ari_shared_life_state,public.ari_shared_life_inputs,public.ari_shared_life_limits from public,anon,authenticated;
grant select,insert,update on public.ari_shared_life_state,public.ari_shared_life_inputs,public.ari_shared_life_limits to service_role;
-- Identity is verified against Supabase Auth by the service before calling this RPC.
-- Separate per-account limits and one shared aggregate; no text, chat identifiers, profiles or health data.
create function public.ari_shared_submit(p_user uuid,p_kind integer) returns boolean
language plpgsql security invoker set search_path='' as $$
declare accepted boolean;
begin
  if p_kind is null or p_kind not between 1 and 10 or p_user is null then return false; end if;
  insert into public.ari_shared_life_limits as l(user_id,next_at) values(p_user,clock_timestamp()+interval '15 seconds')
  on conflict(user_id) do update set next_at=excluded.next_at where l.next_at<=clock_timestamp()
  returning true into accepted;
  if not coalesce(accepted,false) then return false; end if;
  update public.ari_shared_life_inputs set totals[p_kind]=totals[p_kind]+1,last_activity=clock_timestamp() where id=1;
  return true;
end $$;
-- Commit only under a held lease. Pending input totals are monotonic; capture at claim and
-- acknowledge those totals with the state in one commit, so crashes/retries cannot lose or double-apply inputs.
create function public.ari_shared_claim(p_token uuid,p_owner boolean) returns table(state jsonb,revision bigint,consumed bigint[],totals bigint[])
language sql security invoker set search_path='' as $$
  update public.ari_shared_life_state s set lease_token=p_token,lease_until=clock_timestamp()+interval '30 seconds'
  from public.ari_shared_life_inputs i where s.id=1 and i.id=1
  and (s.lease_until is null or s.lease_until<clock_timestamp())
  and (p_owner or (s.next_at<=clock_timestamp() and (s.consumed<>i.totals or i.last_activity>clock_timestamp()-interval '90 seconds')))
  returning s.state,s.revision,s.consumed,i.totals;
$$;
create function public.ari_shared_commit(p_token uuid,p_revision bigint,p_state jsonb,p_public jsonb,p_consumed bigint[])
returns boolean language sql security invoker set search_path='' as $$
  with committed as (update public.ari_shared_life_state s set state=p_state,public_state=p_public,consumed=p_consumed,revision=revision+1,
    lease_token=null,lease_until=null,next_at=clock_timestamp()+interval '15 seconds'
    where id=1 and lease_token=p_token and revision=p_revision and lease_until>clock_timestamp() returning 1)
  select exists(select 1 from committed);
$$;
create function public.ari_shared_release(p_token uuid) returns void
language sql security invoker set search_path='' as $$
  update public.ari_shared_life_state set lease_token=null,lease_until=null where id=1 and lease_token=p_token;
$$;
revoke all on function public.ari_shared_submit(uuid,integer), public.ari_shared_claim(uuid,boolean), public.ari_shared_commit(uuid,bigint,jsonb,jsonb,bigint[]), public.ari_shared_release(uuid) from public,anon,authenticated;
grant execute on function public.ari_shared_submit(uuid,integer), public.ari_shared_claim(uuid,boolean), public.ari_shared_commit(uuid,bigint,jsonb,jsonb,bigint[]), public.ari_shared_release(uuid) to service_role;
