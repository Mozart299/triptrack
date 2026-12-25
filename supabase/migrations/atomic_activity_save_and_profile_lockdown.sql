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
