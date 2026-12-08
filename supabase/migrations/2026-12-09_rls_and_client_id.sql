-- Migration for the EXISTING live database (the repo schema.sql already includes
-- these for fresh setups). Run once in the Supabase SQL editor. Safe to re-run.
--
-- What it does:
--   1. Turns on row-level security for profiles, transactions and goals, with
--      policies that limit every operation to the signed-in user's own rows.
--   2. Adds transactions.client_id + a unique index so retried saves from the
--      app cannot create duplicate rows.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_owner" ON public.profiles;
CREATE POLICY "profiles_owner" ON public.profiles
  FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "transactions_owner" ON public.transactions;
CREATE POLICY "transactions_owner" ON public.transactions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "goals_owner" ON public.goals;
CREATE POLICY "goals_owner" ON public.goals
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS client_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS transactions_user_client_id_key
  ON public.transactions (user_id, client_id) WHERE client_id IS NOT NULL;
