-- Security-rule tests. Run with: psql -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql
-- (after shim.sql and 0001_init.sql). Any failed expectation aborts with an error.
\set ON_ERROR_STOP on
begin;

create function pg_temp.expect_fail(q text, label text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    return;  -- failed as expected
  end;
  raise exception 'EXPECTED FAILURE BUT SUCCEEDED: %', label;
end $$;
grant execute on function pg_temp.expect_fail(text, text) to public;

create function pg_temp.expect_count(q text, want int, label text) returns void language plpgsql as $$
declare got int;
begin
  execute 'select count(*) from (' || q || ') t' into got;
  if got <> want then raise exception 'COUNT MISMATCH for %: wanted %, got %', label, want, got; end if;
end $$;
grant execute on function pg_temp.expect_count(text, int, text) to public;

create function pg_temp.expect_affected(q text, want int, label text) returns void language plpgsql as $$
declare got int;
begin
  execute q;
  get diagnostics got = row_count;
  if got <> want then raise exception 'ROWS AFFECTED MISMATCH for %: wanted %, got %', label, want, got; end if;
end $$;
grant execute on function pg_temp.expect_affected(text, int, text) to public;

-- people: A and B are participants, C is the admin
insert into auth.users (id, email, raw_user_meta_data) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.com', '{"full_name":"Ada"}'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.com', '{"full_name":"Ben"}'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.com', '{"full_name":"Chief"}');
insert into public.admins values ('cccccccc-0000-0000-0000-000000000003');

-- accounts get a profile and plan automatically
select pg_temp.expect_count('select 1 from public.profiles', 3, 'profiles created by trigger');
select pg_temp.expect_count('select 1 from public.submissions', 3, 'submissions created by trigger');

-- seed one answer and goal for B (as the table owner)
insert into public.answers (submission_id, question_key, value)
  select id, 'proud', '"B private"' from public.submissions where user_id = 'bbbbbbbb-0000-0000-0000-000000000002';
insert into public.goals (id, submission_id, title)
  select '99999999-0000-0000-0000-000000000009', id, 'B goal' from public.submissions where user_id = 'bbbbbbbb-0000-0000-0000-000000000002';

-- remember B's submission id so tests can aim at it directly
select set_config('t.bsub', (select id::text from public.submissions where user_id = 'bbbbbbbb-0000-0000-0000-000000000002'), false);

-- ============ anonymous visitors see nothing
set local role anon;
select pg_temp.expect_fail('select * from public.submissions', 'anon reads submissions');
select pg_temp.expect_fail('select * from public.answers', 'anon reads answers');
reset role;

-- ============ participant A
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);

select pg_temp.expect_count('select 1 from public.submissions', 1, 'A sees only own submission');
select pg_temp.expect_count('select 1 from public.profiles', 1, 'A sees only own profile');
select pg_temp.expect_count('select 1 from public.answers', 0, 'A cannot see B answers');
select pg_temp.expect_count('select 1 from public.goals', 0, 'A cannot see B goals');
select pg_temp.expect_fail('select * from public.admins', 'A reads admins');
select pg_temp.expect_count('select 1 from public.facilitator_notes', 0, 'A sees no notes');
select pg_temp.expect_fail($q$insert into public.facilitator_notes (submission_id, body) select id, 'x' from public.submissions$q$, 'A writes notes');
select pg_temp.expect_fail($q$select public.admin_reopen_submission(id) from public.submissions$q$, 'A reopens');
select pg_temp.expect_count('select 1 where public.is_admin()', 0, 'A is not admin');

-- A can write to own plan
insert into public.answers (submission_id, question_key, value)
  select id, 'proud', '"A answer"' from public.submissions;
insert into public.answers (submission_id, question_key, value)
  select id, 'proud', '"A answer v2"' from public.submissions
  on conflict (submission_id, question_key) do update set value = excluded.value;
select pg_temp.expect_count($q$select 1 from public.answers where value = '"A answer v2"'::jsonb$q$, 1, 'A upsert works');
insert into public.goals (id, submission_id, title, steps)
  select gen_random_uuid(), id, 'A goal', array['s1','s2'] from public.submissions;
-- more than three goals is fine
insert into public.goals (submission_id, title) select id, 'g2' from public.submissions;
insert into public.goals (submission_id, title) select id, 'g3' from public.submissions;
insert into public.goals (submission_id, title) select id, 'g4' from public.submissions;
insert into public.goals (submission_id, title) select id, 'g5' from public.submissions;
select pg_temp.expect_count('select 1 from public.goals', 5, 'A can add more than three goals');

-- A cannot write into B's plan
select pg_temp.expect_fail($q$insert into public.answers (submission_id, question_key, value)
  values (current_setting('t.bsub')::uuid, 'hack', '"x"')$q$, 'A writes into B plan');
select pg_temp.expect_fail($q$insert into public.goals (submission_id, title)
  values (current_setting('t.bsub')::uuid, 'hack')$q$, 'A adds goal to B plan');
-- A cannot take over B's goal by reusing its id
select pg_temp.expect_fail($q$insert into public.goals (id, submission_id, title)
  select '99999999-0000-0000-0000-000000000009', id, 'stolen' from public.submissions
  on conflict (id) do update set title = excluded.title, submission_id = excluded.submission_id$q$, 'A hijacks B goal id');
-- A cannot change protected columns
select pg_temp.expect_fail($q$update public.submissions set user_id = 'bbbbbbbb-0000-0000-0000-000000000002'$q$, 'A changes user_id');
select pg_temp.expect_fail($q$update public.submissions set submitted_at = null$q$, 'A edits submitted_at');

-- A submits, then is locked out
update public.submissions set status = 'submitted';
select pg_temp.expect_count($q$select 1 from public.submissions where status = 'submitted' and submitted_at is not null$q$, 1, 'submit stamps time');
select pg_temp.expect_fail($q$insert into public.answers (submission_id, question_key, value) select id, 'late', '"x"' from public.submissions$q$, 'A writes after submit');
select pg_temp.expect_affected($q$update public.answers set value = '"late edit"'$q$, 0, 'A updates after submit');
select pg_temp.expect_affected($q$delete from public.goals$q$, 0, 'A deletes after submit');
select pg_temp.expect_affected($q$update public.submissions set status = 'in_progress'$q$, 0, 'A reopens self');
select pg_temp.expect_count('select 1 from public.answers', 1, 'A can still read own answers after submit');
reset role;

-- ============ participant B cannot see A
set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', true);
select pg_temp.expect_count('select 1 from public.answers', 1, 'B sees only own answers');
select pg_temp.expect_count($q$select 1 from public.answers where value::text like '%A answer%'$q$, 0, 'B cannot read A answers');
reset role;

-- ============ admin C
set local role authenticated;
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', true);
select pg_temp.expect_count('select 1 where public.is_admin()', 1, 'C is admin');
select pg_temp.expect_count('select 1 from public.submissions', 3, 'admin sees all submissions');
select pg_temp.expect_count('select 1 from public.profiles', 3, 'admin sees all profiles');
select pg_temp.expect_count('select 1 from public.answers', 2, 'admin sees all answers');
select pg_temp.expect_count('select 1 from public.goals', 6, 'admin sees all goals');
select pg_temp.expect_fail($q$insert into public.answers (submission_id, question_key, value) select id, 'admin', '"x"' from public.submissions$q$, 'admin writes answers');
select pg_temp.expect_affected($q$update public.goals set title = 'changed'$q$, 0, 'admin edits goals');
select pg_temp.expect_fail('select * from public.admins', 'admin reads admins table directly');
insert into public.facilitator_notes (submission_id, body) select id, 'note' from public.submissions limit 1;
select pg_temp.expect_count('select 1 from public.facilitator_notes', 1, 'admin writes and reads notes');
-- reopen A
select public.admin_reopen_submission(id) from public.submissions where user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.expect_count($q$select 1 from public.submissions where status = 'in_progress' and submitted_at is null and user_id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$, 1, 'admin reopened A');
reset role;

-- ============ A can edit again after reopen
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
insert into public.answers (submission_id, question_key, value) select id, 'after', '"ok"' from public.submissions;
select pg_temp.expect_count('select 1 from public.answers', 2, 'A edits after reopen');
reset role;

-- ============ the guide
-- (0002 seeded six draft chapters, all unpublished)
set local role anon;
select pg_temp.expect_fail('select * from public.guide_chapters', 'anon reads guide');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', true);
select pg_temp.expect_count('select 1 from public.guide_chapters', 0, 'participant sees no drafts');
reset role;

update public.guide_chapters set published = true where slug = 'the-skills-that-last';

set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', true);
select pg_temp.expect_count('select 1 from public.guide_chapters', 1, 'participant sees only the published chapter');
select pg_temp.expect_fail($q$insert into public.guide_chapters (slug, title) values ('hack', 'x')$q$, 'participant adds chapter');
select pg_temp.expect_affected($q$update public.guide_chapters set title = 'hacked'$q$, 0, 'participant edits chapter');
select pg_temp.expect_affected($q$delete from public.guide_chapters$q$, 0, 'participant deletes chapter');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', true);
select pg_temp.expect_count('select 1 from public.guide_chapters', 6, 'admin sees drafts and published');
insert into public.guide_chapters (position, slug, title, body, published) values (9, 'new-one', 'New one', 'text', false);
select pg_temp.expect_count('select 1 from public.guide_chapters', 7, 'admin adds a chapter');
select pg_temp.expect_affected($q$update public.guide_chapters set body = 'edited' where slug = 'new-one'$q$, 1, 'admin edits a chapter');
select pg_temp.expect_affected($q$delete from public.guide_chapters where slug = 'new-one'$q$, 1, 'admin deletes a chapter');
select pg_temp.expect_fail($q$insert into public.guide_chapters (slug, title) values ('Bad Slug!', 'x')$q$, 'bad slug rejected');
reset role;

-- deleting an account removes everything
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.expect_count('select 1 from public.goals where title like ''A goal''', 0, 'cascade delete');

rollback;
\echo ALL RLS TESTS PASSED
