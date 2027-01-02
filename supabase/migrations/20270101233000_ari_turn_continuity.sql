-- One record per existing event. No copied messages or independent retention.
begin;
set local lock_timeout = '3s';
alter table public.ari_conversation_turns add column if not exists continuity_v90 jsonb;
comment on column public.ari_conversation_turns.continuity_v90 is
  'Versioned text offsets and historical status only. Never authorization. Deleted with its source turn.';
commit;
