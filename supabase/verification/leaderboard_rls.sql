-- DEV/TEST ONLY. Synthetic identities and scores are rolled back.
begin;
insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000003');
insert into public.ranked_moderators values ('00000000-0000-4000-8000-000000000003');

set local role service_role;
do $$
declare
  owner uuid := '00000000-0000-4000-8000-000000000001';
  reporter_a uuid := '00000000-0000-4000-8000-000000000002';
  reporter_b uuid := '00000000-0000-4000-8000-000000000003';
  token uuid;
  entry uuid;
begin
  if public.ranked_issue(owner, 'easy', 15, 'easy-garden', 'desktop') is not null then
    raise exception 'Token issued without opt-in';
  end if;
  perform public.ranked_set_profile(owner, 'Fern Runner');
  token := public.ranked_issue(owner, 'easy', 15, 'easy-garden', 'desktop');
  if public.ranked_publish(reporter_a, token, 15000, 60, 99) is not null then
    raise exception 'Another user consumed the token';
  end if;
  entry := public.ranked_publish(owner, token, 15000, 60, 99);
  if entry is null or entry = token then
    raise exception 'Owner could not publish with a separate entry ID';
  end if;
  if public.ranked_publish(owner, token, 15000, 60, 99) is not null then
    raise exception 'Token replay protection failed';
  end if;
  token := public.ranked_issue(owner, 'easy', 15, 'easy-garden', 'desktop');
  update public.ranked_tokens set expires_at = clock_timestamp() - interval '1 second' where id = token;
  if public.ranked_publish(owner, token, 15000, 60, 99) is not null then
    raise exception 'Expired token was accepted';
  end if;
  perform set_config('typing_race_check.entry', entry::text, true);
  if public.ranked_report(owner, entry) then
    raise exception 'Self-report was accepted';
  end if;
  if not public.ranked_report(reporter_a, entry) then
    raise exception 'First report was rejected';
  end if;
  if not public.ranked_report(reporter_a, entry) then
    raise exception 'Duplicate report should be idempotent';
  end if;
end $$;

set local role anon;
do $$
begin
  if (select count(*) from public.leaderboard_scores where id = current_setting('typing_race_check.entry')::uuid) <> 1 then
    raise exception 'Visible score missing after one distinct reporter';
  end if;
  begin
    perform user_id from public.ranked_entries;
    raise exception 'Owner ID exposed';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.ranked_set_profile('00000000-0000-4000-8000-000000000001', 'Injected alias');
    raise exception 'Anonymous role can write';
  exception when insufficient_privilege then null;
  end;
end $$;

set local role service_role;
select public.ranked_report('00000000-0000-4000-8000-000000000003', current_setting('typing_race_check.entry')::uuid);
set local role authenticated;
do $$
begin
  if exists (select from public.leaderboard_scores where id = current_setting('typing_race_check.entry')::uuid) then
    raise exception 'Score still visible after two distinct reports';
  end if;
  begin
    perform count(*) from public.ranked_reports;
    raise exception 'Reports exposed';
  exception when insufficient_privilege then null;
  end;
end $$;

set local role service_role;
do $$
declare
  entry uuid := current_setting('typing_race_check.entry')::uuid;
  moderator uuid := '00000000-0000-4000-8000-000000000003';
  owner uuid := '00000000-0000-4000-8000-000000000001';
begin
  begin
    perform public.ranked_moderate(owner, entry, 'restore', 'Unauthorized');
    raise exception 'Ordinary player can moderate';
  exception when insufficient_privilege then null;
  end;
  if not public.ranked_moderate(moderator, entry, 'restore', 'Reviewed') then
    raise exception 'Restore failed';
  end if;
  if not exists (select from public.ranked_audit where entry_id = entry and moderator_id = moderator and decision = 'restore') or
     not exists (select from public.ranked_entries where id = entry and visibility = 'visible') then
    raise exception 'Audit or restored visibility missing';
  end if;
  perform public.ranked_set_profile(owner, null);
end $$;
set local role anon;
do $$
begin
  if exists (select from public.leaderboard_scores where id = current_setting('typing_race_check.entry')::uuid) then
    raise exception 'Opted-out score is still visible';
  end if;
end $$;
select 'PASS: ranked opt-in, token ownership and replay, public projection, report deduplication, threshold, audited moderation, opt-out' as result;
rollback;
