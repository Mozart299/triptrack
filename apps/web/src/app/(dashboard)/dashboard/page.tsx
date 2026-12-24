import { redirect } from 'next/navigation';
import DashboardView, {
  type FeaturedTripData,
} from '@/components/features/DashboardView';
import { loadActivityCosts, loadJourneyParticipants } from '@/lib/journey-data';
import { createClient } from '@/lib/supabase/server';
import { loadTripSummaries } from '@/lib/trips';
import type { Activity } from '@/types';

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const trips = await loadTripSummaries(supabase);
  // Trips are ordered happening-now first, then soonest upcoming.
  const featuredTrip = trips[0]?.status !== 'past' ? trips[0] : undefined;

  let featured: FeaturedTripData | null = null;
  if (featuredTrip) {
    const [{ data: activities }, participants] = await Promise.all([
      supabase.from('activities').select('*').eq('journey_id', featuredTrip.id),
      loadJourneyParticipants(supabase, featuredTrip.id),
    ]);
    const tripActivities = (activities ?? []) as Activity[];
    const isOwner = featuredTrip.ownerId === user.id;

    featured = {
      trip: featuredTrip,
      activities: tripActivities,
      activityCosts: await loadActivityCosts(
        supabase,
        tripActivities.map((a) => a.id),
      ),
      participants,
      manageableIds: tripActivities
        .filter((a) => isOwner || a.user_id === user.id)
        .map((a) => a.id),
    };
  }

  return (
    <DashboardView
      userName={user.user_metadata?.full_name || 'Traveler'}
      currentUserId={user.id}
      featured={featured}
      otherTrips={trips.filter((t) => t.id !== featuredTrip?.id)}
    />
  );
}
