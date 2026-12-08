-- Profiles table for user profile details
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT,
  salary_aed NUMERIC DEFAULT 0,
  tier TEXT CHECK (tier IN ('HUSTLER', 'PROFESSIONAL', 'HIGH_ROLLER')),
  rent_amount NUMERIC DEFAULT 0,
  rent_cheques INT DEFAULT 4,
  payday_day INT DEFAULT 1,
  remittance_target NUMERIC DEFAULT 0,
  loan_emi NUMERIC DEFAULT 0,
  lifestyle_area TEXT,
  habibi_score INT DEFAULT 75,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Active transactions parsed from SMS or uploaded statements
CREATE TABLE public.transactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  merchant TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  category TEXT NOT NULL,
  date DATE NOT NULL,
  client_id TEXT, -- client-generated key so a retried save never inserts twice
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- One row per (user, client_id): a retry of the same save is a no-op, not a duplicate.
CREATE UNIQUE INDEX transactions_user_client_id_key
  ON public.transactions (user_id, client_id) WHERE client_id IS NOT NULL;

-- Active Saving Goal Challenges
CREATE TABLE public.goals (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  goal_name TEXT NOT NULL,
  target_amount NUMERIC NOT NULL,
  current_amount NUMERIC DEFAULT 0,
  deadline DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Row-level security. The browser talks to Supabase directly with the anon key,
-- so these policies are what stop one signed-in user from reading or changing
-- another user's rows. Every row is private to its owner.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_owner" ON public.profiles
  FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "transactions_owner" ON public.transactions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "goals_owner" ON public.goals
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
