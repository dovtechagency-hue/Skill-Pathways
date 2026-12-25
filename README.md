# The Inner World Project: 2027 Edition

An invite-only web app where a small group of people reflect on their year, set goals and plan projects,
then download a designed PDF. Built for The Victor Olubodun (TVO).

**Stack:** React + TypeScript, Vite, Tailwind CSS, Supabase (Postgres, Auth, Row Level Security, Edge Functions), Vercel, `@react-pdf/renderer`.

**Start here:** [`docs/SETUP.md`](docs/SETUP.md)

## Layout
```
src/
  app/                 routes
  components/          small shared pieces (Field, Globe)
  content/             all questions and wording (edit here)
  features/auth        welcome, sign-in (email one-time code), route guards
  features/questionnaire   the six parts, autosave wiring, review, done
  features/pdf         PDF document, fonts, download button
  features/admin       participants list, add/remove, plan viewer, private notes, guide editor
  features/guide       the Guide pages participants read
  lib/                 Supabase client, autosave engine (saveQueue), helpers
supabase/
  migrations/0001_init.sql   tables, security rules, helper functions
  migrations/0002_guide.sql  the editable Guide (chapters table, rules, first draft)
  functions/                 two admin-only Edge Functions
  tests/                     security-rule tests (plain PostgreSQL)
docs/SETUP.md
```

## How the pieces stay safe
- Every table has Row Level Security. A participant can read and write only their own plan, and only until they submit.
- The administrator can read everything and change nothing in participants' answers.
- Accounts are created only by the admin-only Edge Function. Public sign-up is switched off.
- Only the public anon key is in the browser.
