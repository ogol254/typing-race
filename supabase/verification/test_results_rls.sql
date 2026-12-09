-- DEV/TEST ONLY. Run the entire script in the approved project's SQL Editor.
-- Uses synthetic identities and rolls back all rows at the end.
begin;

select set_config('typing_race_check.user_a', gen_random_uuid()::text, true),
       set_config('typing_race_check.user_b', gen_random_uuid()::text, true),
       set_config('typing_race_check.result_a', gen_random_uuid()::text, true),
       set_config('typing_race_check.result_b', gen_random_uuid()::text, true);

insert into auth.users (id, email)
select id, 'typing-race-rls-' || id::text || '@example.invalid'
from (values
  (current_setting('typing_race_check.user_a')::uuid),
  (current_setting('typing_race_check.user_b')::uuid)
) as fixture(id);

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('typing_race_check.user_a'), true);

do $$
declare
  owner_id uuid := current_setting('typing_race_check.user_a')::uuid;
  row_id uuid := current_setting('typing_race_check.result_a')::uuid;
begin
  if current_user <> 'authenticated' or auth.uid() is distinct from owner_id then
    raise exception 'Expected authenticated role as user A';
  end if;

  insert into public.test_results
    (id, difficulty, duration_seconds, elapsed_ms, gross_wpm, net_wpm, accuracy, correct_chars, incorrect_chars, passage_id)
  values (row_id, 'easy', 15, 15000, 8, 8, 100, 10, 0, 'rls-verification');

  if not exists (select 1 from public.test_results where id = row_id and user_id = owner_id) then
    raise exception 'User A cannot read their own saved result';
  end if;

  begin
    insert into public.test_results
      (id, difficulty, duration_seconds, elapsed_ms, gross_wpm, net_wpm, accuracy, correct_chars, incorrect_chars, passage_id)
    values (row_id, 'easy', 15, 15000, 8, 8, 100, 10, 0, 'rls-verification');
    raise exception 'Duplicate result ID was accepted';
  exception when unique_violation then
    null;
  end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('typing_race_check.user_b'), true);

do $$
declare
  user_a uuid := current_setting('typing_race_check.user_a')::uuid;
  user_b uuid := current_setting('typing_race_check.user_b')::uuid;
  result_a uuid := current_setting('typing_race_check.result_a')::uuid;
  result_b uuid := current_setting('typing_race_check.result_b')::uuid;
begin
  if current_user <> 'authenticated' or auth.uid() is distinct from user_b then
    raise exception 'Expected authenticated role as user B';
  end if;

  if exists (select 1 from public.test_results where id = result_a) then
    raise exception 'User B can read user A''s result';
  end if;

  begin
    insert into public.test_results
      (id, user_id, difficulty, duration_seconds, elapsed_ms, gross_wpm, net_wpm, accuracy, correct_chars, incorrect_chars, passage_id)
    values (result_b, user_a, 'easy', 15, 15000, 8, 8, 100, 10, 0, 'rls-verification');
    raise exception 'User B can insert a result under user A''s ownership';
  exception when insufficient_privilege then
    null;
  end;

  insert into public.test_results
    (id, difficulty, duration_seconds, elapsed_ms, gross_wpm, net_wpm, accuracy, correct_chars, incorrect_chars, passage_id)
  values (result_b, 'easy', 15, 15000, 8, 8, 100, 10, 0, 'rls-verification');

  if not exists (select 1 from public.test_results where id = result_b and user_id = user_b) then
    raise exception 'User B cannot read their own saved result';
  end if;

  begin
    update public.test_results set user_id = user_b where id = result_a;
    if found then raise exception 'User B can reassign user A''s result'; end if;
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.test_results set user_id = user_a where id = result_b;
    if found then raise exception 'User B can transfer their own result to user A'; end if;
  exception when insufficient_privilege then
    null;
  end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('typing_race_check.user_a'), true);

do $$
begin
  if exists (select 1 from public.test_results where id = current_setting('typing_race_check.result_b')::uuid) then
    raise exception 'User A can read user B''s result';
  end if;
end $$;

select 'PASS: owner access, two-way read isolation, foreign-owner write denial, reassignment denial, duplicate prevention' as result;
rollback;
