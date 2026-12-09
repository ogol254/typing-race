create table if not exists public.test_results (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  schema_version integer not null default 1 check (schema_version = 1),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  duration_seconds integer not null check (duration_seconds in (15, 30, 60)),
  elapsed_ms integer not null check (elapsed_ms between 0 and duration_seconds * 1000),
  gross_wpm numeric not null check (gross_wpm >= 0),
  net_wpm numeric not null check (net_wpm >= 0),
  accuracy numeric not null check (accuracy between 0 and 100),
  correct_chars integer not null check (correct_chars >= 0),
  incorrect_chars integer not null check (incorrect_chars >= 0),
  passage_id text not null check (char_length(passage_id) between 1 and 100),
  constraint test_results_id_user_unique unique (id, user_id)
);

create index if not exists test_results_user_created_idx
  on public.test_results (user_id, created_at desc);

alter table public.test_results enable row level security;
revoke all on public.test_results from anon, authenticated;
grant select, insert on public.test_results to authenticated;

drop policy if exists "read own results" on public.test_results;
create policy "read own results" on public.test_results
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "insert own results" on public.test_results;
create policy "insert own results" on public.test_results
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
