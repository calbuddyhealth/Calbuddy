-- One synthetic organism snapshot per authenticated account. No chat or health data.
create table if not exists public.ari_life_organisms (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  constraint ari_life_state_valid check (
    jsonb_typeof(state) = 'object' and octet_length(state::text) <= 4096
    and state ? 'version' and state ->> 'version' = '1'
    and state ? 'updatedAt' and jsonb_typeof(state -> 'updatedAt') = 'number'
  )
);
alter table public.ari_life_organisms enable row level security;
revoke all on table public.ari_life_organisms from public, anon, authenticated;
grant select, insert, update, delete on table public.ari_life_organisms to authenticated;
create policy "ari_life_select_own" on public.ari_life_organisms for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "ari_life_insert_own" on public.ari_life_organisms for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "ari_life_update_own" on public.ari_life_organisms for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "ari_life_delete_own" on public.ari_life_organisms for delete to authenticated
  using ((select auth.uid()) = user_id);
