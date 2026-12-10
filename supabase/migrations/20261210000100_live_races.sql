create table public.live_races (
  id uuid primary key default gen_random_uuid(),
  room_code text unique check (room_code is null or room_code ~ '^[A-F0-9]{8}$'),
  mode text not null check (mode in ('quick_match', 'room_code')),
  host_user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'running', 'completed', 'cancelled', 'expired')),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  duration_seconds integer not null check (duration_seconds in (15, 30, 60)),
  passage_id text not null check (char_length(passage_id) between 1 and 40),
  is_test boolean not null default true,
  created_at timestamptz not null default now(),
  starts_at timestamptz,
  expires_at timestamptz not null default now() + interval '15 minutes'
);
create index live_races_waiting_idx on public.live_races (difficulty, duration_seconds, passage_id, created_at)
  where status = 'waiting' and mode = 'quick_match';
create index live_races_room_code_idx on public.live_races (room_code) where room_code is not null;

create table public.live_race_players (
  race_id uuid not null references public.live_races (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (display_name ~ '^[A-Za-z0-9][A-Za-z0-9 _-]{1,23}$' and display_name = btrim(display_name)),
  joined_at timestamptz not null default now(),
  finished_at timestamptz,
  primary key (race_id, user_id)
);
create index live_race_players_user_idx on public.live_race_players (user_id, joined_at desc);

-- Private service-side attempt records back completion analytics and prevent replay.
create table public.race_completions (
  id uuid primary key default gen_random_uuid(),
  race_id uuid not null references public.live_races (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  completed_at timestamptz not null default now(),
  elapsed_ms integer not null check (elapsed_ms between 1 and 60000),
  net_wpm numeric not null check (net_wpm >= 0 and net_wpm < 'Infinity'::numeric),
  accuracy numeric not null check (accuracy between 0 and 100),
  is_test boolean not null default true,
  is_bot boolean not null default false,
  unique (race_id, user_id)
);
create index race_completions_month_idx on public.race_completions (completed_at, user_id) where is_test = false;

create table public.race_bots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 1 and 240),
  flagged_at timestamptz not null default now()
);

create table public.race_join_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index race_join_attempts_user_time_idx on public.race_join_attempts (user_id, attempted_at desc);

alter table public.live_races enable row level security;
alter table public.live_race_players enable row level security;
alter table public.race_completions enable row level security;
alter table public.race_join_attempts enable row level security;
alter table public.race_bots enable row level security;

revoke all on public.live_races, public.live_race_players, public.race_completions, public.race_join_attempts, public.race_bots
  from public, anon, authenticated;
grant select, insert, delete on public.race_bots to service_role;
grant select (id, room_code, mode, status, difficulty, duration_seconds, passage_id, created_at, starts_at, expires_at)
  on public.live_races to authenticated;
grant select (race_id, display_name, joined_at, finished_at)
  on public.live_race_players to authenticated;

create function public.race_is_member(p_race uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.live_race_players p
    where p.race_id = p_race and p.user_id = (select auth.uid())
  );
$$;
revoke execute on function public.race_is_member(uuid) from public, anon;
grant execute on function public.race_is_member(uuid) to authenticated;

create policy "members read own live races" on public.live_races
  for select to authenticated using ((select public.race_is_member(id)));
create policy "members read race participants" on public.live_race_players
  for select to authenticated using ((select public.race_is_member(race_id)));

-- Supabase private Realtime topics use `typing-race:<race uuid>`.
create policy "race members receive private realtime" on realtime.messages
  for select to authenticated using (
    realtime.messages.extension in ('broadcast', 'presence')
    and realtime.topic() ~ '^typing-race:[0-9a-f-]{36}$'
    and (select public.race_is_member(replace(realtime.topic(), 'typing-race:', '')::uuid))
  );
create policy "race members send private realtime" on realtime.messages
  for insert to authenticated with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and realtime.topic() ~ '^typing-race:[0-9a-f-]{36}$'
    and (select public.race_is_member(replace(realtime.topic(), 'typing-race:', '')::uuid))
  );

create function public.race_snapshot(p_user uuid, p_race uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  snapshot jsonb;
begin
  if not exists (select 1 from public.live_race_players where race_id = p_race and user_id = p_user) then
    return null;
  end if;
  select jsonb_build_object(
    'id', r.id,
    'roomCode', r.room_code,
    'mode', r.mode,
    'status', r.status,
    'difficulty', r.difficulty,
    'durationSeconds', r.duration_seconds,
    'passageId', r.passage_id,
    'createdAt', r.created_at,
    'startsAt', r.starts_at,
    'expiresAt', r.expires_at,
    'isHost', r.host_user_id = p_user,
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'displayName', p.display_name,
        'finished', p.finished_at is not null
      ) order by p.joined_at)
      from public.live_race_players p where p.race_id = r.id
    ), '[]'::jsonb)
  ) into snapshot
  from public.live_races r where r.id = p_race;
  return snapshot;
end $$;

create function public.race_create_room(
  p_user uuid, p_difficulty text, p_duration integer, p_passage text, p_name text, p_is_test boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  room public.live_races;
  code text;
begin
  loop
    code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.live_races where room_code = code);
  end loop;
  insert into public.live_races (room_code, mode, host_user_id, difficulty, duration_seconds, passage_id, is_test)
    values (code, 'room_code', p_user, p_difficulty, p_duration, p_passage, p_is_test) returning * into room;
  insert into public.live_race_players (race_id, user_id, display_name) values (room.id, p_user, p_name);
  return public.race_snapshot(p_user, room.id);
end $$;

create function public.race_join_room(p_user uuid, p_code text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  room public.live_races;
  player_count integer;
  recent_attempts integer;
begin
  delete from public.race_join_attempts where attempted_at < now() - interval '15 minutes';
  insert into public.race_join_attempts (user_id) values (p_user);
  select count(*) into recent_attempts from public.race_join_attempts
    where user_id = p_user and attempted_at > now() - interval '15 minutes';
  if recent_attempts > 20 then raise exception using errcode = 'P0001', message = 'rate_limited'; end if;

  select * into room from public.live_races where room_code = upper(p_code) for update;
  if not found or room.status <> 'waiting' or room.expires_at <= now() then
    raise exception using errcode = 'P0001', message = 'room_unavailable';
  end if;
  select count(*) into player_count from public.live_race_players where race_id = room.id;
  if player_count >= 6 then raise exception using errcode = 'P0001', message = 'room_full'; end if;
  insert into public.live_race_players (race_id, user_id, display_name) values (room.id, p_user, p_name)
    on conflict (race_id, user_id) do nothing;
  return public.race_snapshot(p_user, room.id);
end $$;

create function public.race_quick_match(
  p_user uuid, p_difficulty text, p_duration integer, p_passage text, p_name text, p_is_test boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  room public.live_races;
begin
  perform pg_advisory_xact_lock(hashtext(p_difficulty || ':' || p_duration::text || ':' || p_passage));
  select r.* into room from public.live_races r
  where r.mode = 'quick_match' and r.status = 'waiting' and r.expires_at > now()
    and r.difficulty = p_difficulty and r.duration_seconds = p_duration and r.passage_id = p_passage
    and not exists (select 1 from public.live_race_players p where p.race_id = r.id and p.user_id = p_user)
    and (select count(*) from public.live_race_players p where p.race_id = r.id) = 1
  order by r.created_at for update skip locked limit 1;

  if found then
    insert into public.live_race_players (race_id, user_id, display_name) values (room.id, p_user, p_name);
    update public.live_races set status = 'running', starts_at = now() + interval '3 seconds' where id = room.id returning * into room;
  else
    insert into public.live_races (mode, host_user_id, difficulty, duration_seconds, passage_id, is_test)
      values ('quick_match', p_user, p_difficulty, p_duration, p_passage, p_is_test) returning * into room;
    insert into public.live_race_players (race_id, user_id, display_name) values (room.id, p_user, p_name);
  end if;
  return public.race_snapshot(p_user, room.id);
end $$;

create function public.race_start(p_user uuid, p_race uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  room public.live_races;
  player_count integer;
begin
  select * into room from public.live_races where id = p_race for update;
  if not found or room.host_user_id <> p_user or room.mode <> 'room_code' or room.status <> 'waiting' then
    raise exception using errcode = 'P0001', message = 'race_not_startable';
  end if;
  select count(*) into player_count from public.live_race_players where race_id = p_race;
  if player_count < 2 then raise exception using errcode = 'P0001', message = 'need_opponent'; end if;
  update public.live_races set status = 'running', starts_at = now() + interval '3 seconds' where id = p_race returning * into room;
  return public.race_snapshot(p_user, room.id);
end $$;

create function public.race_cancel_waiting(p_user uuid, p_race uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  room public.live_races;
  next_host uuid;
begin
  select * into room from public.live_races where id = p_race for update;
  if not found or room.status <> 'waiting' then return false; end if;
  delete from public.live_race_players where race_id = p_race and user_id = p_user;
  if room.host_user_id = p_user then
    select user_id into next_host from public.live_race_players where race_id = p_race order by joined_at limit 1;
    if next_host is null then
      update public.live_races set status = 'cancelled' where id = p_race;
    else
      update public.live_races set host_user_id = next_host where id = p_race;
    end if;
  end if;
  return true;
end $$;

create function public.race_complete(
  p_user uuid, p_race uuid, p_elapsed integer, p_net_wpm numeric, p_accuracy numeric
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  room public.live_races;
begin
  select * into room from public.live_races where id = p_race for update;
  if not found or room.status <> 'running' or room.starts_at > now() then return false; end if;
  if not exists (select 1 from public.live_race_players where race_id = p_race and user_id = p_user) then return false; end if;
  if p_elapsed < 1 or p_elapsed > room.duration_seconds * 1000 then return false; end if;
  insert into public.race_completions (race_id, user_id, elapsed_ms, net_wpm, accuracy, is_test, is_bot)
    values (p_race, p_user, p_elapsed, p_net_wpm, p_accuracy, room.is_test,
      exists (select 1 from public.race_bots where user_id = p_user))
    on conflict (race_id, user_id) do nothing;
  if not found then return false; end if;
  update public.live_race_players set finished_at = now() where race_id = p_race and user_id = p_user;
  if not exists (select 1 from public.live_race_players where race_id = p_race and finished_at is null) then
    update public.live_races set status = 'completed' where id = p_race;
  end if;
  return true;
end $$;

create function public.race_analytics(p_month date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  month_start timestamptz;
  month_end timestamptz;
  metrics jsonb;
begin
  if date_trunc('month', p_month)::date <> p_month then
    raise exception using errcode = '22023', message = 'month_must_be_first_day';
  end if;
  month_start := p_month::timestamp at time zone 'Africa/Nairobi';
  month_end := (p_month + interval '1 month')::timestamp at time zone 'Africa/Nairobi';
  with qualifying as (
    select user_id, completed_at from public.race_completions
    where completed_at >= month_start and completed_at < month_end and not is_test and not is_bot
  ), returned as (
    select distinct first.user_id
    from qualifying first
    join qualifying later on later.user_id = first.user_id
      and later.completed_at >= first.completed_at + interval '1 day'
      and later.completed_at <= first.completed_at + interval '7 days'
  ), starts as (
    select count(*) as participants
    from public.live_race_players p
    join public.live_races r on r.id = p.race_id
    where r.status in ('running', 'completed') and not r.is_test
      and r.starts_at >= month_start and r.starts_at < month_end
  ), finishes as (
    select count(*) as completed from qualifying
  )
  select jsonb_build_object(
    'month', p_month,
    'uniqueMonthlyPlayers', (select count(distinct user_id) from qualifying),
    'raceCompletions', (select count(*) from qualifying),
    'returningPlayers', (select count(*) from returned),
    'raceCompletionRate', case when (select participants from starts) = 0 then null
      else round((select completed from finishes)::numeric / (select participants from starts), 4) end
  ) into metrics;
  return metrics;
end $$;

revoke execute on function public.race_snapshot(uuid, uuid), public.race_create_room(uuid, text, integer, text, text, boolean),
  public.race_join_room(uuid, text, text), public.race_quick_match(uuid, text, integer, text, text, boolean),
  public.race_start(uuid, uuid), public.race_cancel_waiting(uuid, uuid),
  public.race_complete(uuid, uuid, integer, numeric, numeric), public.race_analytics(date)
  from public, anon, authenticated;
grant execute on function public.race_snapshot(uuid, uuid), public.race_create_room(uuid, text, integer, text, text, boolean),
  public.race_join_room(uuid, text, text), public.race_quick_match(uuid, text, integer, text, text, boolean),
  public.race_start(uuid, uuid), public.race_cancel_waiting(uuid, uuid),
  public.race_complete(uuid, uuid, integer, numeric, numeric), public.race_analytics(date)
  to service_role;
