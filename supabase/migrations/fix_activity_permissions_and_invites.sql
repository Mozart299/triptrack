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
