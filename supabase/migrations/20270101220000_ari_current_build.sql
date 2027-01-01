-- Optional, self-described attributes used only for the Home illustration.
alter table public.profiles
  add column avatar_muscularity text check (avatar_muscularity in ('low','average','high')),
  add column avatar_frame text check (avatar_frame in ('small','medium','large'));
