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
