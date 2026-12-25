# Security-rule tests

These check the Row Level Security rules on a plain PostgreSQL (not on Supabase itself).
`shim.sql` imitates the small part of Supabase the migration needs. Never run it on Supabase.

```
psql -v ON_ERROR_STOP=1 -f supabase/tests/shim.sql -f supabase/migrations/0001_init.sql
psql -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql
```
The last line printed should be `ALL RLS TESTS PASSED`.
