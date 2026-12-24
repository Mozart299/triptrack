-- Let journey owners cancel pending invites from the app.
DROP POLICY IF EXISTS "Journey owners can cancel pending invites" ON pending_invites;
CREATE POLICY "Journey owners can cancel pending invites"
  ON pending_invites FOR DELETE
  USING (public.is_journey_owner(journey_id));
