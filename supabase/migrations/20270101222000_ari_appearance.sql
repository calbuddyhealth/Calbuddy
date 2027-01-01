alter table public.profiles add column avatar_tone smallint check (avatar_tone between 1 and 6);

-- Keep the optional write-in out of profile-wide reads and chat contexts.
create table public.ari_identity_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  ethnicity text not null check (length(btrim(ethnicity)) between 1 and 100)
);
alter table public.ari_identity_preferences enable row level security;
revoke all on public.ari_identity_preferences from public, anon, authenticated;
grant select, insert, update, delete on public.ari_identity_preferences to authenticated;
create policy own_identity_preferences on public.ari_identity_preferences
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
