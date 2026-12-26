set local lock_timeout = '3s';
alter table public.ari_shared_life_state
  drop constraint ari_shared_life_state_state_check,
  drop constraint ari_shared_life_state_public_state_check,
  add constraint ari_shared_life_state_state_check check (
    jsonb_typeof(state)='object' and state->>'version'='1'
    and (octet_length(state::text)<=65536 or coalesce((
      state#>>'{live,body,codec}'='zlib1'
      and jsonb_typeof(state#>'{live,body,data}')='string'
      and jsonb_typeof(state#>'{live,body,bytes}')='number'
      and (state#>>'{live,body,bytes}')::numeric between 1 and 393216
      and octet_length(state::text)<=393216
    ),false))
  ),
  add constraint ari_shared_life_state_public_state_check check (
    jsonb_typeof(public_state)='object'
    and (octet_length(public_state::text)<=65536 or coalesce((
      public_state#>>'{live,body,codec}'='zlib1'
      and jsonb_typeof(public_state#>'{live,body,data}')='string'
      and jsonb_typeof(public_state#>'{live,body,bytes}')='number'
      and (public_state#>>'{live,body,bytes}')::numeric between 1 and 393216
      and octet_length(public_state::text)<=393216
    ),false))
  );
