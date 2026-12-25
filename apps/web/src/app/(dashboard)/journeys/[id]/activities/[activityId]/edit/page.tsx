import { notFound, redirect } from 'next/navigation';
import EditActivityView from '@/components/features/EditActivityView';
import { loadJourneyParticipants } from '@/lib/journey-data';
import { createClient } from '@/lib/supabase/server';

interface EditActivityPageProps {
  params: Promise<{ id: string; activityId: string }>;
}

export default async function EditActivityPage({
  params,
}: EditActivityPageProps) {
  const { id, activityId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: journey }, { data: activity }, participants] =
    await Promise.all([
      supabase
        .from('journeys')
        .select('currency, timezone, user_id, start_date, end_date')
        .eq('id', id)
        .single(),
      supabase
        .from('activities')
        .select('*')
        .eq('id', activityId)
        .eq('journey_id', id)
        .single(),
      loadJourneyParticipants(supabase, id),
    ]);
  if (!journey || !activity) notFound();

  // Only the activity's creator or the trip owner may edit it.
  if (user.id !== activity.user_id && user.id !== journey.user_id) {
    redirect(`/journeys/${id}`);
  }

  let initialParticipantCosts: {
    userId: string;
    amount: number;
    notes?: string;
  }[] = [];
  if (activity.cost_split_type === 'individual') {
    const { data: costs, error: costsError } = await supabase
      .from('activity_participant_costs')
      .select('user_id, amount, notes')
      .eq('activity_id', activityId);
    // Saving a form with missing costs would erase them.
    if (costsError) throw costsError;
    initialParticipantCosts = (costs ?? []).map((c) => ({
      userId: c.user_id,
      amount: Number(c.amount),
      notes: c.notes || undefined,
    }));
  }

  return (
    <EditActivityView
      journeyId={id}
      activity={activity}
      currency={journey.currency}
      timezone={journey.timezone}
      tripStart={journey.start_date}
      tripEnd={journey.end_date}
      participants={participants}
      currentUserId={user.id}
      initialParticipantCosts={initialParticipantCosts}
    />
  );
}
