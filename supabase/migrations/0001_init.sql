-- The Inner World Project: 2027 Edition. Database setup.
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- Safe to read top to bottom: tables, then rules (Row Level Security), then helpers.

-- ---------------------------------------------------------------- tables

create table public.editions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
insert into public.editions (name) values ('2027 Edition');

-- One row per person. Created automatically when an account is created.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  created_at timestamptz not null default now()
);

-- Who is an administrator. Managed by hand in the SQL editor, never from the app.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  edition_id uuid not null references public.editions (id),
  questionnaire_version text not null default 'v1',
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  current_part int not null default 0 check (current_part between 0 and 5),
  last_saved_at timestamptz not null default now(),
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);

-- One row per answered question.
create table public.answers (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  question_key text not null check (char_length(question_key) between 1 and 60),
  value jsonb not null default '""'::jsonb check (octet_length(value::text) <= 20000),
  updated_at timestamptz not null default now(),
  unique (submission_id, question_key)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  position int not null default 0,
  title text not null default '' check (char_length(title) <= 5000),
  why text not null default '' check (char_length(why) <= 5000),
  success text not null default '' check (char_length(success) <= 5000),
  become text not null default '' check (char_length(become) <= 5000),
  steps text[] not null default '{}' check (cardinality(steps) <= 10),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  position int not null default 0,
  name text not null default '' check (char_length(name) <= 5000),
  what text not null default '' check (char_length(what) <= 5000),
  need text not null default '' check (char_length(need) <= 5000),
  challenge text not null default '' check (char_length(challenge) <= 5000),
  steps text[] not null default '{}' check (cardinality(steps) <= 10),
  updated_at timestamptz not null default now()
);

-- Private notes by the administrator. Participants can never read these.
create table public.facilitator_notes (
  submission_id uuid primary key references public.submissions (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 20000),
  updated_at timestamptz not null default now()
);

create index on public.answers (submission_id);
create index on public.goals (submission_id);
create index on public.projects (submission_id);

-- ---------------------------------------------------------------- helper functions
-- These run with the table owner's rights so that the rules below can use them safely.

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create function public.owns_submission(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.submissions s where s.id = sid and s.user_id = auth.uid());
$$;

create function public.owns_open_submission(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.submissions s
    where s.id = sid and s.user_id = auth.uid() and s.status = 'in_progress'
  );
$$;

-- Admin only: let a participant edit again after they submitted.
create function public.admin_reopen_submission(sid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.submissions set status = 'in_progress', submitted_at = null where id = sid;
end;
$$;

-- Creates the profile and an empty plan whenever an account is created.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare ed uuid;
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.email, ''));
  select id into ed from public.editions order by created_at desc limit 1;
  insert into public.submissions (user_id, edition_id) values (new.id, ed);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keeps "last active" fresh whenever anything in a plan changes.
create function public.touch_submission() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.submissions set last_saved_at = now()
  where id = coalesce(new.submission_id, old.submission_id);
  return null;
end;
$$;

create trigger touch_answers after insert or update or delete on public.answers
  for each row execute function public.touch_submission();
create trigger touch_goals after insert or update or delete on public.goals
  for each row execute function public.touch_submission();
create trigger touch_projects after insert or update or delete on public.projects
  for each row execute function public.touch_submission();

create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_updated_at before update on public.answers
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.goals
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.facilitator_notes
  for each row execute function public.set_updated_at();

-- Stamps the submission time on the server (the browser cannot fake it).
create function public.stamp_submission() returns trigger
language plpgsql as $$
begin
  if new.status = 'submitted' and old.status <> 'submitted' then
    new.submitted_at = now();
  end if;
  return new;
end;
$$;

create trigger stamp_submission before update on public.submissions
  for each row execute function public.stamp_submission();

-- ---------------------------------------------------------------- who may call what

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.touch_submission() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.owns_submission(uuid) from public, anon;
revoke execute on function public.owns_open_submission(uuid) from public, anon;
revoke execute on function public.admin_reopen_submission(uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.owns_submission(uuid) to authenticated;
grant execute on function public.owns_open_submission(uuid) to authenticated;
grant execute on function public.admin_reopen_submission(uuid) to authenticated;

-- ---------------------------------------------------------------- row level security
-- Every table is locked by default. The rules below open only what is needed.

alter table public.editions enable row level security;
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.submissions enable row level security;
alter table public.answers enable row level security;
alter table public.goals enable row level security;
alter table public.projects enable row level security;
alter table public.facilitator_notes enable row level security;

-- Start from nothing, then grant only what the app needs.
revoke all on all tables in schema public from anon, authenticated;
-- The two admin Edge Functions use the service_role. Grant it access explicitly so they
-- work whatever the project's "grant API access to new tables automatically" setting is.
grant all on all tables in schema public to service_role;

grant select on public.editions, public.profiles to authenticated;
grant select on public.submissions to authenticated;
-- Participants may only change these two columns of their own submission.
grant update (current_part, status) on public.submissions to authenticated;
grant select, insert, update, delete on public.answers, public.goals, public.projects to authenticated;
grant select, insert, update, delete on public.facilitator_notes to authenticated;
-- public.admins: no grants and no rules, so the app can never read or change it.

create policy editions_read on public.editions for select to authenticated using (true);

create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy submissions_read on public.submissions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
-- A participant can change their submission only while it is still open.
create policy submissions_update on public.submissions for update to authenticated
  using (user_id = auth.uid() and status = 'in_progress')
  with check (user_id = auth.uid());

-- answers, goals, projects: owner reads always, writes only while open; admin reads all, writes nothing.
create policy answers_read on public.answers for select to authenticated
  using (public.owns_submission(submission_id) or public.is_admin());
create policy answers_insert on public.answers for insert to authenticated
  with check (public.owns_open_submission(submission_id));
create policy answers_update on public.answers for update to authenticated
  using (public.owns_open_submission(submission_id)) with check (public.owns_open_submission(submission_id));
create policy answers_delete on public.answers for delete to authenticated
  using (public.owns_open_submission(submission_id));

create policy goals_read on public.goals for select to authenticated
  using (public.owns_submission(submission_id) or public.is_admin());
create policy goals_insert on public.goals for insert to authenticated
  with check (public.owns_open_submission(submission_id));
create policy goals_update on public.goals for update to authenticated
  using (public.owns_open_submission(submission_id)) with check (public.owns_open_submission(submission_id));
create policy goals_delete on public.goals for delete to authenticated
  using (public.owns_open_submission(submission_id));

create policy projects_read on public.projects for select to authenticated
  using (public.owns_submission(submission_id) or public.is_admin());
create policy projects_insert on public.projects for insert to authenticated
  with check (public.owns_open_submission(submission_id));
create policy projects_update on public.projects for update to authenticated
  using (public.owns_open_submission(submission_id)) with check (public.owns_open_submission(submission_id));
create policy projects_delete on public.projects for delete to authenticated
  using (public.owns_open_submission(submission_id));

-- Notes: administrators only.
create policy notes_admin on public.facilitator_notes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
