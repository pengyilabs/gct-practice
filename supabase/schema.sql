-- Run once in the Supabase SQL editor (or through the Management API).
-- Every row is owned by auth.uid(); the policies are what make the public
-- anon key safe to ship in the browser bundle.

create table if not exists public.progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pack_id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, pack_id)
);

create table if not exists public.vocab (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  word_key text not null,
  w text not null,
  py text not null default '',
  pos text not null default '',
  gloss text not null default '',
  lvl int not null default 0,
  ctx text not null default '',
  source text not null default '',
  saved_at bigint not null default 0,
  primary key (user_id, word_key)
);

create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;
alter table public.vocab enable row level security;
alter table public.settings enable row level security;

drop policy if exists "own progress" on public.progress;
create policy "own progress" on public.progress
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own vocab" on public.vocab;
create policy "own vocab" on public.vocab
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own settings" on public.settings;
create policy "own settings" on public.settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
