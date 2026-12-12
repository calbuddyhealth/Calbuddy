-- Review and apply in the intended environment before enabling the feature.
begin;
create table if not exists public.ari_owner_pet (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seed integer not null check (seed > 0),
  name text not null default 'Unnamed' check (char_length(name) between 1 and 40),
  born_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  interactions integer not null default 0 check (interactions >= 0),
  mutations integer not null default 0 check (mutations >= 0),
  revision integer not null default 0 check (revision >= 0),
  brain jsonb not null default '{}'::jsonb check (jsonb_typeof(brain) = 'object' and octet_length(brain::text) <= 8192),
  history jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array' and jsonb_array_length(history) <= 30)
);
alter table public.ari_owner_pet enable row level security;
revoke all on table public.ari_owner_pet from public, anon, authenticated;
grant select, insert, update on table public.ari_owner_pet to service_role;
commit;
