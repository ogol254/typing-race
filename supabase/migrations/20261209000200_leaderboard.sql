create table public.ranked_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  alias text check (alias ~ '^[A-Za-z0-9][A-Za-z0-9 _-]{2,23}$' and alias = btrim(alias))
);

create table public.ranked_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.ranked_profiles on delete cascade,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  duration_seconds integer not null check (duration_seconds in (15, 30, 60)),
  passage_id text not null check (length(passage_id) between 1 and 40),
  device text not null check (device in ('desktop', 'mobile')),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '5 minutes'
);
create index ranked_tokens_owner_idx on public.ranked_tokens (user_id, expires_at);

create table public.ranked_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.ranked_profiles on delete cascade,
  alias text not null,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  device text not null check (device in ('desktop', 'mobile')),
  elapsed_ms integer not null check (elapsed_ms between 1 and 60000),
  net_wpm numeric not null check (net_wpm >= 0 and net_wpm < 'Infinity'::numeric),
  accuracy numeric not null check (accuracy between 0 and 100),
  created_at timestamptz not null default now(),
  visibility text not null default 'visible' check (visibility in ('visible', 'reported', 'hidden', 'removed', 'withdrawn')),
  reviewed_at timestamptz
);
create index ranked_entries_owner_idx on public.ranked_entries (user_id);
create index ranked_entries_order_idx
  on public.ranked_entries (net_wpm desc, accuracy desc, created_at, id) where visibility = 'visible';

create table public.ranked_reports (
  entry_id uuid references public.ranked_entries on delete cascade,
  reporter_id uuid references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (entry_id, reporter_id)
);
create index ranked_reports_reporter_idx on public.ranked_reports (reporter_id);

create table public.ranked_moderators (
  user_id uuid primary key references auth.users on delete cascade
);

-- Keep audit evidence if the entry or moderator account is later deleted.
create table public.ranked_audit (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null,
  moderator_id uuid not null,
  previous_visibility text not null,
  decision text not null check (decision in ('hide', 'restore', 'remove')),
  reason text not null check (length(btrim(reason)) between 1 and 240),
  created_at timestamptz not null default now()
);

alter table public.ranked_profiles enable row level security;
alter table public.ranked_tokens enable row level security;
alter table public.ranked_entries enable row level security;
alter table public.ranked_reports enable row level security;
alter table public.ranked_moderators enable row level security;
alter table public.ranked_audit enable row level security;

revoke all on public.ranked_profiles, public.ranked_tokens, public.ranked_entries, public.ranked_reports,
  public.ranked_moderators, public.ranked_audit from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.ranked_profiles, public.ranked_tokens, public.ranked_entries,
  public.ranked_reports to service_role;
grant select on public.ranked_moderators to service_role;
grant select, insert on public.ranked_audit to service_role;

create policy "read visible ranked scores" on public.ranked_entries
  for select to anon, authenticated using (visibility = 'visible');

grant select (id, alias, difficulty, device, elapsed_ms, net_wpm, accuracy, created_at)
  on public.ranked_entries to anon, authenticated;

create view public.leaderboard_scores with (security_invoker = true) as
  select id, alias, difficulty, device, elapsed_ms, net_wpm, accuracy, created_at
  from public.ranked_entries;
revoke all on public.leaderboard_scores from public, anon, authenticated;
grant select on public.leaderboard_scores to anon, authenticated;

create function public.ranked_profile(p_user uuid) returns text
language sql stable security invoker set search_path = '' as $$
  select alias from public.ranked_profiles where user_id = p_user;
$$;

create function public.ranked_set_profile(p_user uuid, p_alias text) returns text
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.ranked_profiles (user_id, alias) values (p_user, p_alias)
    on conflict (user_id) do update set alias = excluded.alias;
  if p_alias is null then
    delete from public.ranked_tokens where user_id = p_user;
    update public.ranked_entries set visibility = 'withdrawn'
      where user_id = p_user and visibility in ('visible', 'reported', 'hidden');
  else
    update public.ranked_entries set alias = p_alias
      where user_id = p_user and visibility in ('visible', 'reported', 'hidden');
  end if;
  return p_alias;
end $$;

create function public.ranked_issue(p_user uuid, p_difficulty text, p_duration integer, p_passage text, p_device text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  token uuid;
begin
  perform 1 from public.ranked_profiles where user_id = p_user and alias is not null for update;
  if not found then return null; end if;
  delete from public.ranked_tokens where user_id = p_user and expires_at <= now();
  insert into public.ranked_tokens (user_id, difficulty, duration_seconds, passage_id, device)
    values (p_user, p_difficulty, p_duration, p_passage, p_device) returning id into token;
  return token;
end $$;

create function public.ranked_publish(p_user uuid, p_token uuid, p_elapsed integer, p_wpm numeric, p_accuracy numeric)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  public_alias text;
  token public.ranked_tokens;
  entry_id uuid;
begin
  select alias into public_alias from public.ranked_profiles where user_id = p_user for update;
  if public_alias is null then return null; end if;
  delete from public.ranked_tokens where id = p_token and user_id = p_user and expires_at > clock_timestamp()
    and p_elapsed between 1 and duration_seconds * 1000
    returning * into token;
  if not found then return null; end if;
  insert into public.ranked_entries (user_id, alias, difficulty, device, elapsed_ms, net_wpm, accuracy)
    values (p_user, public_alias, token.difficulty, token.device, p_elapsed, p_wpm, p_accuracy) returning id into entry_id;
  return entry_id;
end $$;

create function public.ranked_report(p_user uuid, p_entry uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  entry public.ranked_entries;
begin
  select * into entry from public.ranked_entries where id = p_entry for update;
  if not found or entry.user_id = p_user then return false; end if;
  if exists (select from public.ranked_reports where entry_id = p_entry and reporter_id = p_user) then
    return true;
  end if;
  if entry.visibility <> 'visible' then return false; end if;
  insert into public.ranked_reports (entry_id, reporter_id, created_at) values (p_entry, p_user, clock_timestamp());
  if (select count(*) from public.ranked_reports where entry_id = p_entry
      and (entry.reviewed_at is null or created_at > entry.reviewed_at)) >= 2 then
    update public.ranked_entries set visibility = 'reported' where id = p_entry;
  end if;
  return true;
end $$;

create function public.ranked_moderate(p_user uuid, p_entry uuid, p_decision text, p_reason text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  prior text;
  next_visibility text;
begin
  if not exists (select from public.ranked_moderators where user_id = p_user) then
    raise insufficient_privilege using message = 'Moderator membership required';
  end if;
  select visibility into prior from public.ranked_entries where id = p_entry for update;
  if not found or prior in ('removed', 'withdrawn') then return false; end if;
  next_visibility := case p_decision when 'hide' then 'hidden' when 'restore' then 'visible' when 'remove' then 'removed' end;
  update public.ranked_entries set visibility = next_visibility, reviewed_at = clock_timestamp() where id = p_entry;
  insert into public.ranked_audit (entry_id, moderator_id, previous_visibility, decision, reason)
    values (p_entry, p_user, prior, p_decision, p_reason);
  return true;
end $$;

revoke execute on function public.ranked_profile(uuid), public.ranked_set_profile(uuid, text),
  public.ranked_issue(uuid, text, integer, text, text), public.ranked_publish(uuid, uuid, integer, numeric, numeric),
  public.ranked_report(uuid, uuid), public.ranked_moderate(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.ranked_profile(uuid), public.ranked_set_profile(uuid, text),
  public.ranked_issue(uuid, text, integer, text, text), public.ranked_publish(uuid, uuid, integer, numeric, numeric),
  public.ranked_report(uuid, uuid), public.ranked_moderate(uuid, uuid, text, text) to service_role;
