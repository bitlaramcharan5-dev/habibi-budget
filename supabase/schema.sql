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
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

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
