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
