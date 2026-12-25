-- TripTrack Database Schema for Supabase
-- This schema supports journey tracking, activity management, and expense splitting

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT
);

-- Journeys table (trips/travels)
CREATE TABLE IF NOT EXISTS journeys (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  destination TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT CHECK (status IN ('planning', 'active', 'completed')) DEFAULT 'planning',
  cover_image_url TEXT,
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN (
    'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY',
    'SEK', 'NZD', 'MXN', 'SGD', 'HKD', 'NOK', 'KRW', 'TRY',
    'INR', 'RUB', 'BRL', 'ZAR', 'DKK', 'PLN', 'THB', 'IDR',
    'HUF', 'CZK', 'ILS', 'CLP', 'PHP', 'AED', 'COP', 'SAR',
    'MYR', 'RON', 'ARS', 'VND', 'UGX', 'KES', 'NGN', 'EGP', 'PKR'
  ))
);

-- Journey participants (for shared trips)
CREATE TABLE IF NOT EXISTS journey_participants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT CHECK (role IN ('owner', 'participant')) DEFAULT 'participant',
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(journey_id, user_id)
);

-- Activities table
CREATE TABLE IF NOT EXISTS activities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  paid_by UUID REFERENCES profiles(id),
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  scheduled_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  category TEXT CHECK (category IN ('transport', 'accommodation', 'dining', 'sightseeing', 'entertainment', 'other')) DEFAULT 'other',
  notes TEXT,
  estimated_cost NUMERIC(10, 2),
  cost_split_type TEXT CHECK (cost_split_type IN ('equal', 'individual', 'none')) DEFAULT 'none',
  cost_paid BOOLEAN DEFAULT false,
  split_participants UUID[] DEFAULT '{}'
);

-- Add estimated_cost column if upgrading an existing database
ALTER TABLE IF EXISTS activities
  ADD COLUMN IF NOT EXISTS estimated_cost NUMERIC(10,2);

-- Add paid_by column if upgrading an existing database
ALTER TABLE IF EXISTS activities
  ADD COLUMN IF NOT EXISTS paid_by UUID REFERENCES profiles(id);

-- Backfill paid_by from activity creator for existing activities
UPDATE activities
SET paid_by = user_id
WHERE paid_by IS NULL;

-- Add cost_split_type column if upgrading an existing database
ALTER TABLE IF EXISTS activities
  ADD COLUMN IF NOT EXISTS cost_split_type TEXT CHECK (cost_split_type IN ('equal', 'individual', 'none')) DEFAULT 'none';

-- Add cost_paid column if upgrading an existing database
ALTER TABLE IF EXISTS activities
  ADD COLUMN IF NOT EXISTS cost_paid BOOLEAN DEFAULT false;

-- Add split_participants column if upgrading an existing database
ALTER TABLE IF EXISTS activities
  ADD COLUMN IF NOT EXISTS split_participants UUID[] DEFAULT '{}';

-- Expenses table
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES activities(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  currency TEXT DEFAULT 'USD',
  category TEXT CHECK (category IN ('transport', 'accommodation', 'food', 'activities', 'shopping', 'other')) DEFAULT 'other',
  paid_by UUID NOT NULL REFERENCES profiles(id),
  split_with UUID[] DEFAULT '{}',
  notes TEXT,
  receipt_url TEXT
);

-- Activity participant costs (for individual cost splitting)
CREATE TABLE IF NOT EXISTS activity_participant_costs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  activity_id UUID NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  notes TEXT,
  UNIQUE(activity_id, user_id)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_journeys_user_id ON journeys(user_id);
CREATE INDEX IF NOT EXISTS idx_journeys_status ON journeys(status);
CREATE INDEX IF NOT EXISTS idx_journeys_start_date ON journeys(start_date);
CREATE INDEX IF NOT EXISTS idx_journey_participants_journey_id ON journey_participants(journey_id);
CREATE INDEX IF NOT EXISTS idx_journey_participants_user_id ON journey_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_activities_journey_id ON activities(journey_id);
CREATE INDEX IF NOT EXISTS idx_activities_user_id ON activities(user_id);
CREATE INDEX IF NOT EXISTS idx_activities_scheduled_at ON activities(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_expenses_journey_id ON expenses(journey_id);
CREATE INDEX IF NOT EXISTS idx_expenses_user_id ON expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_paid_by ON expenses(paid_by);
CREATE INDEX IF NOT EXISTS idx_activity_participant_costs_activity_id ON activity_participant_costs(activity_id);
CREATE INDEX IF NOT EXISTS idx_activity_participant_costs_user_id ON activity_participant_costs(user_id);

-- Row Level Security (RLS) Policies

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE journeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE journey_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_participant_costs ENABLE ROW LEVEL SECURITY;

-- Helper to check journey membership (text wrapper).
-- `auth.uid()` returns text in some contexts, so provide a TEXT-accepting overload
-- that casts to UUID and checks membership. This must be defined before
-- policies that call it to avoid "function does not exist" errors.
CREATE OR REPLACE FUNCTION public.is_journey_participant(
  p_journey_id UUID,
  p_user_id TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.journey_participants
    WHERE journey_id = p_journey_id AND user_id = p_user_id::uuid
  );
$$;

-- UUID-UUID overload: allow callers that already have UUID typed user_id
CREATE OR REPLACE FUNCTION public.is_journey_participant(
  p_journey_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.journey_participants
    WHERE journey_id = p_journey_id AND user_id = p_user_id
  );
$$;

-- Helpers to check if a user is an owner for a journey.
CREATE OR REPLACE FUNCTION public.is_journey_participant_owner(
  p_journey_id UUID,
  p_user_id TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.journey_participants
    WHERE journey_id = p_journey_id AND user_id = p_user_id::uuid AND role = 'owner'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_journey_participant_owner(
  p_journey_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.journey_participants
    WHERE journey_id = p_journey_id AND user_id = p_user_id AND role = 'owner'
  );
$$;

-- Profiles policies
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON profiles;
CREATE POLICY "Public profiles are viewable by everyone"
  ON profiles FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can view their own journeys" ON journeys;
CREATE POLICY "Users can view their own journeys"
  ON journeys FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.is_journey_participant(id, auth.uid())
  );

DROP POLICY IF EXISTS "Users can create their own journeys" ON journeys;
CREATE POLICY "Users can create their own journeys"
  ON journeys FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own journeys" ON journeys;
CREATE POLICY "Users can update their own journeys"
  ON journeys FOR UPDATE
  USING (
    auth.uid() = user_id
    OR public.is_journey_participant_owner(id, auth.uid())
  );

DROP POLICY IF EXISTS "Users can delete their own journeys" ON journeys;
CREATE POLICY "Users can delete their own journeys"
  ON journeys FOR DELETE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view participants of their journeys" ON journey_participants;
CREATE POLICY "Users can view participants of their journeys"
  ON journey_participants FOR SELECT
  USING (
    -- Allow a user to see their own participant row, any participant of the same journey,
    -- or the journey owner. Use a SECURITY DEFINER helper to safely check membership
    -- without causing RLS recursion.
    auth.uid() = user_id
    OR public.is_journey_participant(journey_participants.journey_id, auth.uid())
  );

DROP POLICY IF EXISTS "Journey owners can add participants" ON journey_participants;
CREATE POLICY "Journey owners can add participants"
  ON journey_participants FOR INSERT
  WITH CHECK (
    auth.uid() IN (
      SELECT user_id FROM journeys WHERE id = journey_id
    )
  );

DROP POLICY IF EXISTS "Journey owners can remove participants" ON journey_participants;
CREATE POLICY "Journey owners can remove participants"
  ON journey_participants FOR DELETE
  USING (
    auth.uid() IN (
      SELECT user_id FROM journeys WHERE id = journey_id
    )
  );

-- Activities policies
DROP POLICY IF EXISTS "Users can view activities in their journeys" ON activities;
CREATE POLICY "Users can view activities in their journeys"
  ON activities FOR SELECT
  USING (
    auth.uid() IN (
      SELECT user_id FROM journey_participants WHERE journey_id = activities.journey_id
    )
    OR auth.uid() IN (
      SELECT user_id FROM journeys WHERE id = activities.journey_id
    )
  );

DROP POLICY IF EXISTS "Users can create activities in their journeys" ON activities;
CREATE POLICY "Users can create activities in their journeys"
  ON activities FOR INSERT
  WITH CHECK (
    auth.uid() IN (
      SELECT user_id FROM journey_participants WHERE journey_id = journey_id
    )
    OR auth.uid() IN (
      SELECT user_id FROM journeys WHERE id = journey_id
    )
  );

DROP POLICY IF EXISTS "Users can update activities they created" ON activities;
CREATE POLICY "Users can update activities they created"
  ON activities FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete activities they created" ON activities;
CREATE POLICY "Users can delete activities they created"
  ON activities FOR DELETE
  USING (auth.uid() = user_id);

-- Expenses policies
DROP POLICY IF EXISTS "Users can view expenses in their journeys" ON expenses;
CREATE POLICY "Users can view expenses in their journeys"
  ON expenses FOR SELECT
  USING (
    auth.uid() IN (
      SELECT user_id FROM journey_participants WHERE journey_id = expenses.journey_id
    )
    OR auth.uid() IN (
      SELECT user_id FROM journeys WHERE id = expenses.journey_id
    )
  );

DROP POLICY IF EXISTS "Users can create expenses in their journeys" ON expenses;
CREATE POLICY "Users can create expenses in their journeys"
  ON expenses FOR INSERT
  WITH CHECK (
    auth.uid() IN (
      SELECT user_id FROM journey_participants WHERE journey_id = journey_id
    )
    OR auth.uid() IN (
      SELECT user_id FROM journeys WHERE id = journey_id
    )
  );

DROP POLICY IF EXISTS "Users can update expenses they created" ON expenses;
CREATE POLICY "Users can update expenses they created"
  ON expenses FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete expenses they created" ON expenses;
CREATE POLICY "Users can delete expenses they created"
  ON expenses FOR DELETE
  USING (auth.uid() = user_id);

-- Activity participant costs policies
DROP POLICY IF EXISTS "Users can view activity costs in their journeys" ON activity_participant_costs;
CREATE POLICY "Users can view activity costs in their journeys"
  ON activity_participant_costs FOR SELECT
  USING (
    auth.uid() IN (
      SELECT user_id FROM journey_participants
      WHERE journey_id = (SELECT journey_id FROM activities WHERE id = activity_participant_costs.activity_id)
    )
    OR auth.uid() IN (
      SELECT user_id FROM journeys
      WHERE id = (SELECT journey_id FROM activities WHERE id = activity_participant_costs.activity_id)
    )
  );

DROP POLICY IF EXISTS "Users can create activity costs in their journeys" ON activity_participant_costs;
CREATE POLICY "Users can create activity costs in their journeys"
  ON activity_participant_costs FOR INSERT
  WITH CHECK (
    auth.uid() IN (
      SELECT user_id FROM journey_participants
      WHERE journey_id = (SELECT journey_id FROM activities WHERE id = activity_id)
    )
    OR auth.uid() IN (
      SELECT user_id FROM journeys
      WHERE id = (SELECT journey_id FROM activities WHERE id = activity_id)
    )
  );

DROP POLICY IF EXISTS "Users can update activity costs in their journeys" ON activity_participant_costs;
CREATE POLICY "Users can update activity costs in their journeys"
  ON activity_participant_costs FOR UPDATE
  USING (
    auth.uid() IN (
      SELECT user_id FROM journey_participants
      WHERE journey_id = (SELECT journey_id FROM activities WHERE id = activity_participant_costs.activity_id)
    )
    OR auth.uid() IN (
      SELECT user_id FROM journeys
      WHERE id = (SELECT journey_id FROM activities WHERE id = activity_participant_costs.activity_id)
    )
  );

DROP POLICY IF EXISTS "Users can delete activity costs in their journeys" ON activity_participant_costs;
CREATE POLICY "Users can delete activity costs in their journeys"
  ON activity_participant_costs FOR DELETE
  USING (
    auth.uid() IN (
      SELECT user_id FROM journey_participants
      WHERE journey_id = (SELECT journey_id FROM activities WHERE id = activity_participant_costs.activity_id)
    )
    OR auth.uid() IN (
      SELECT user_id FROM journeys
      WHERE id = (SELECT journey_id FROM activities WHERE id = activity_participant_costs.activity_id)
    )
  );

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_journeys_updated_at ON journeys;
CREATE TRIGGER update_journeys_updated_at
  BEFORE UPDATE ON journeys
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_activities_updated_at ON activities;
CREATE TRIGGER update_activities_updated_at
  BEFORE UPDATE ON activities
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_expenses_updated_at ON expenses;
CREATE TRIGGER update_expenses_updated_at
  BEFORE UPDATE ON expenses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_activity_participant_costs_updated_at ON activity_participant_costs;
CREATE TRIGGER update_activity_participant_costs_updated_at
  BEFORE UPDATE ON activity_participant_costs
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Function to create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for new user signup
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Secure function to return participants for a journey. This runs as
-- SECURITY DEFINER and enforces that the caller is either a participant
-- or the journey owner using the `is_journey_participant` helper.
CREATE OR REPLACE FUNCTION public.get_journey_participants(
  p_journey_id UUID
)
RETURNS TABLE(
  id UUID,
  journey_id UUID,
  user_id UUID,
  role TEXT,
  joined_at TIMESTAMP WITH TIME ZONE,
  full_name TEXT,
  email TEXT,
  avatar_url TEXT
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    jp.id,
    jp.journey_id,
    jp.user_id,
    jp.role,
    jp.joined_at,
    p.full_name,
    p.email,
    p.avatar_url
  FROM public.journey_participants jp
  JOIN public.profiles p ON p.id = jp.user_id
  WHERE jp.journey_id = p_journey_id
    AND (
      public.is_journey_participant(p_journey_id, auth.uid())
      OR auth.uid() = (
        SELECT user_id FROM public.journeys WHERE id = p_journey_id
      )
    );
$$;

-- Allow authenticated users to call the secure function (they still only
-- receive rows if the function's membership check passes).
GRANT EXECUTE ON FUNCTION public.get_journey_participants(UUID) TO authenticated;

-- ---------------------------------------------------------------
-- Permission fixes and pending invites (also in supabase/migrations/fix_activity_permissions_and_invites.sql)
-- ---------------------------------------------------------------
-- 1. Fix activity/expense INSERT policies: the old `WHERE journey_id = journey_id`
--    compared the column to itself, letting any participant of any journey
--    insert into every journey.
-- 2. Only the activity creator or the journey owner may change or delete an
--    activity (check-in, paid status, edits) and its per-participant costs.
-- 3. Add pending_invites for people invited before they have an account.

CREATE OR REPLACE FUNCTION public.is_journey_owner(p_journey_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.journeys
    WHERE id = p_journey_id AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_journey(p_journey_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT public.is_journey_owner(p_journey_id)
    OR public.is_journey_participant(p_journey_id, auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.can_manage_activity(p_activity_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1
    FROM public.activities a
    JOIN public.journeys j ON j.id = a.journey_id
    WHERE a.id = p_activity_id
      AND auth.uid() IN (a.user_id, j.user_id)
  );
$$;

-- Activities
DROP POLICY IF EXISTS "Users can create activities in their journeys" ON activities;
CREATE POLICY "Users can create activities in their journeys"
  ON activities FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND public.can_access_journey(journey_id)
  );

DROP POLICY IF EXISTS "Users can update activities they created" ON activities;
DROP POLICY IF EXISTS "Creators and journey owners can update activities" ON activities;
CREATE POLICY "Creators and journey owners can update activities"
  ON activities FOR UPDATE
  USING (auth.uid() = user_id OR public.is_journey_owner(journey_id))
  WITH CHECK (
    public.can_access_journey(journey_id)
    AND (auth.uid() = user_id OR public.is_journey_owner(journey_id))
  );

DROP POLICY IF EXISTS "Users can delete activities they created" ON activities;
DROP POLICY IF EXISTS "Creators and journey owners can delete activities" ON activities;
CREATE POLICY "Creators and journey owners can delete activities"
  ON activities FOR DELETE
  USING (auth.uid() = user_id OR public.is_journey_owner(journey_id));

-- Expenses
DROP POLICY IF EXISTS "Users can create expenses in their journeys" ON expenses;
CREATE POLICY "Users can create expenses in their journeys"
  ON expenses FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND public.can_access_journey(journey_id)
  );

-- Activity participant costs
DROP POLICY IF EXISTS "Users can create activity costs in their journeys" ON activity_participant_costs;
CREATE POLICY "Users can create activity costs in their journeys"
  ON activity_participant_costs FOR INSERT
  WITH CHECK (public.can_manage_activity(activity_id));

DROP POLICY IF EXISTS "Users can update activity costs in their journeys" ON activity_participant_costs;
CREATE POLICY "Users can update activity costs in their journeys"
  ON activity_participant_costs FOR UPDATE
  USING (public.can_manage_activity(activity_id))
  WITH CHECK (public.can_manage_activity(activity_id));

DROP POLICY IF EXISTS "Users can delete activity costs in their journeys" ON activity_participant_costs;
CREATE POLICY "Users can delete activity costs in their journeys"
  ON activity_participant_costs FOR DELETE
  USING (public.can_manage_activity(activity_id));

-- Pending invites (written only by the invite edge function / accept page,
-- which use the service role; owners can read them).
-- An earlier, hand-made pending_invites table used `email` and a text token.
-- Replace it with the shape the invite code expects (it held no rows).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'pending_invites'
      AND column_name = 'email'
  ) THEN
    DROP TABLE public.pending_invites;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS pending_invites (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  invitee_email TEXT NOT NULL,
  invited_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  token UUID NOT NULL UNIQUE DEFAULT uuid_generate_v4(),
  UNIQUE(journey_id, invitee_email)
);

CREATE INDEX IF NOT EXISTS idx_pending_invites_journey_id ON pending_invites(journey_id);

ALTER TABLE pending_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Journey owners can view pending invites" ON pending_invites;
CREATE POLICY "Journey owners can view pending invites"
  ON pending_invites FOR SELECT
  USING (public.is_journey_owner(journey_id));

-- ---------------------------------------------------------------
-- Restricted profile visibility (also in supabase/migrations/restrict_profile_and_view_policies.sql)
-- ---------------------------------------------------------------
-- 1. Profiles were readable by everyone, including signed-out visitors, which
--    exposed every user's name and email. Limit them to yourself and people
--    you share a journey with.
-- 2. Replace hand-made SELECT policies on journeys and activities with the
--    ones defined in supabase-schema.sql.

CREATE OR REPLACE FUNCTION public.shares_journey_with(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS(
    -- Journeys the caller belongs to, by participation or ownership...
    SELECT 1
    FROM (
      SELECT journey_id FROM public.journey_participants WHERE user_id = auth.uid()
      UNION
      SELECT id FROM public.journeys WHERE user_id = auth.uid()
    ) mine
    -- ...that the other user also belongs to.
    WHERE EXISTS (
        SELECT 1 FROM public.journey_participants jp
        WHERE jp.journey_id = mine.journey_id AND jp.user_id = p_user_id
      )
      OR EXISTS (
        SELECT 1 FROM public.journeys j
        WHERE j.id = mine.journey_id AND j.user_id = p_user_id
      )
  );
$$;

-- Profiles
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON profiles;
DROP POLICY IF EXISTS "Users can view own and fellow travelers' profiles" ON profiles;
CREATE POLICY "Users can view own and fellow travelers' profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.shares_journey_with(id));

-- Journeys
DROP POLICY IF EXISTS "Users can view journeys they own or participate in" ON journeys;
DROP POLICY IF EXISTS "Users can view their own journeys" ON journeys;
CREATE POLICY "Users can view their own journeys"
  ON journeys FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.is_journey_participant(id, auth.uid())
  );

-- Activities
DROP POLICY IF EXISTS "Users can view activities for journeys they participate in" ON activities;
DROP POLICY IF EXISTS "Users can view activities in their journeys" ON activities;
CREATE POLICY "Users can view activities in their journeys"
  ON activities FOR SELECT
  USING (public.can_access_journey(journey_id));

-- Let journey owners cancel pending invites from the app.
DROP POLICY IF EXISTS "Journey owners can cancel pending invites" ON pending_invites;
CREATE POLICY "Journey owners can cancel pending invites"
  ON pending_invites FOR DELETE
  USING (public.is_journey_owner(journey_id));

-- ---------------------------------------------------------------
-- Atomic activity saves and profile lockdown (also in supabase/migrations/atomic_activity_save_and_profile_lockdown.sql)
-- ---------------------------------------------------------------
-- 1. Save an activity and its cost split in one transaction, so a failed split
--    can't lose the old one or leave a half-saved activity behind.
-- 2. Stop users changing their own profiles.email: invites look people up by it.
-- 3. Drop journey_participants_view. It ran with its owner's rights, which
--    bypassed row level security, and nothing uses it.

-- SECURITY INVOKER (the default): the caller's RLS policies still apply.
CREATE OR REPLACE FUNCTION public.save_activity(
  p_journey_id UUID,
  p_activity JSONB,
  p_costs JSONB DEFAULT '[]'::jsonb,
  p_activity_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
  v_input public.activities;
BEGIN
  v_input := jsonb_populate_record(NULL::public.activities, p_activity);

  IF p_activity_id IS NULL THEN
    INSERT INTO public.activities (
      journey_id, user_id, paid_by, title, description, location, scheduled_at,
      category, estimated_cost, notes, cost_split_type, split_participants
    )
    VALUES (
      p_journey_id, auth.uid(), COALESCE(v_input.paid_by, auth.uid()),
      v_input.title, v_input.description, v_input.location,
      v_input.scheduled_at, v_input.category, v_input.estimated_cost,
      v_input.notes, v_input.cost_split_type,
      COALESCE(v_input.split_participants, '{}')
    )
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.activities
    SET
      paid_by = v_input.paid_by,
      title = v_input.title,
      description = v_input.description,
      location = v_input.location,
      scheduled_at = v_input.scheduled_at,
      category = v_input.category,
      estimated_cost = v_input.estimated_cost,
      notes = v_input.notes,
      cost_split_type = v_input.cost_split_type,
      split_participants = COALESCE(v_input.split_participants, '{}')
    WHERE id = p_activity_id AND journey_id = p_journey_id
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Activity not found or not editable'
        USING ERRCODE = '42501';
    END IF;

    DELETE FROM public.activity_participant_costs WHERE activity_id = v_id;
  END IF;

  INSERT INTO public.activity_participant_costs (activity_id, user_id, amount, notes)
  SELECT v_id, c.user_id, c.amount, c.notes
  FROM jsonb_to_recordset(COALESCE(p_costs, '[]'::jsonb))
    AS c(user_id UUID, amount NUMERIC, notes TEXT);

  RETURN v_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_activity(UUID, JSONB, JSONB, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_activity(UUID, JSONB, JSONB, UUID) TO authenticated;

-- RLS limits which rows can be updated; column grants limit which fields.
REVOKE UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (full_name, avatar_url) ON public.profiles TO authenticated;

-- Restore any profile email that no longer matches the account's real address.
UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE u.id = p.id AND u.email IS NOT NULL AND p.email IS DISTINCT FROM u.email;

DROP VIEW IF EXISTS public.journey_participants_view;

-- ---------------------------------------------------------------
-- Settlements, trip timezones and own invites (also in supabase/migrations/settlements_timezones_and_my_invites.sql)
-- ---------------------------------------------------------------
-- 1. Settlements: repayments between travelers, so balances can be cleared.
-- 2. Trip timezones: activity times belong to the destination.
-- 3. Let people see invites sent to their own (confirmed) email in the app.

-- 1. Settlements ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settlements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  from_user UUID NOT NULL REFERENCES profiles(id),
  to_user UUID NOT NULL REFERENCES profiles(id),
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  created_by UUID NOT NULL REFERENCES profiles(id),
  CHECK (from_user <> to_user)
);

CREATE INDEX IF NOT EXISTS idx_settlements_journey_id ON settlements(journey_id);

ALTER TABLE settlements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Travelers can view settlements" ON settlements;
CREATE POLICY "Travelers can view settlements"
  ON settlements FOR SELECT
  USING (public.can_access_journey(journey_id));

-- The owner can record any repayment (including with people who left);
-- travelers can record ones they are part of.
DROP POLICY IF EXISTS "Travelers can record their settlements" ON settlements;
CREATE POLICY "Travelers can record their settlements"
  ON settlements FOR INSERT
  WITH CHECK (
    auth.uid() = created_by
    AND (
      public.is_journey_owner(journey_id)
      OR (
        auth.uid() IN (from_user, to_user)
        AND public.is_journey_participant(journey_id, from_user)
        AND public.is_journey_participant(journey_id, to_user)
      )
    )
  );

DROP POLICY IF EXISTS "Recorders and owners can delete settlements" ON settlements;
CREATE POLICY "Recorders and owners can delete settlements"
  ON settlements FOR DELETE
  USING (
    public.is_journey_owner(journey_id)
    OR (auth.uid() = created_by AND public.can_access_journey(journey_id))
  );

-- 2. Trip timezones ---------------------------------------------------------
-- NULL on existing trips: times keep showing in each viewer's timezone until
-- the owner picks one.
ALTER TABLE journeys ADD COLUMN IF NOT EXISTS timezone TEXT;

COMMENT ON COLUMN journeys.timezone IS 'IANA timezone of the destination, e.g. Europe/Lisbon. Activity times are shown in it.';

-- Changes a trip's timezone while keeping every activity's clock time: 9:00
-- stays 9:00. p_previous_timezone is the zone the times were showing in when
-- the trip has none yet. Runs with the caller's rights, so only the owner can.
CREATE OR REPLACE FUNCTION public.set_journey_timezone(
  p_journey_id UUID,
  p_timezone TEXT,
  p_previous_timezone TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_previous TEXT;
BEGIN
  IF NOT public.is_journey_owner(p_journey_id) THEN
    RAISE EXCEPTION 'Only the trip owner can change its timezone'
      USING ERRCODE = '42501';
  END IF;

  -- The lock stops two saves from both shifting the times.
  SELECT timezone INTO v_previous
  FROM public.journeys WHERE id = p_journey_id FOR UPDATE;
  v_previous := COALESCE(v_previous, p_previous_timezone, p_timezone);

  UPDATE public.journeys SET timezone = p_timezone WHERE id = p_journey_id;

  UPDATE public.activities
  SET scheduled_at = (scheduled_at AT TIME ZONE v_previous) AT TIME ZONE p_timezone
  WHERE journey_id = p_journey_id AND scheduled_at IS NOT NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_journey_timezone(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_journey_timezone(UUID, TEXT, TEXT) TO authenticated;

-- 3. Invites for the signed-in user -----------------------------------------
-- SECURITY DEFINER because invitees can't read the trip yet. Matches on the
-- account's confirmed email only.
CREATE OR REPLACE FUNCTION public.get_my_pending_invites()
RETURNS TABLE(
  token UUID,
  title TEXT,
  destination TEXT,
  start_date DATE,
  end_date DATE,
  invited_by_name TEXT
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT i.token, j.title, j.destination, j.start_date, j.end_date, p.full_name
  FROM public.pending_invites i
  JOIN auth.users u
    ON u.id = auth.uid()
    AND u.email_confirmed_at IS NOT NULL
    AND lower(u.email) = lower(i.invitee_email)
  JOIN public.journeys j ON j.id = i.journey_id
  LEFT JOIN public.profiles p ON p.id = i.invited_by
  WHERE NOT public.is_journey_participant(i.journey_id, auth.uid())
  ORDER BY i.created_at DESC;
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_pending_invites() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_pending_invites() TO authenticated;
