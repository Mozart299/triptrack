import { redirect } from 'next/navigation';

// Activities now live in each trip's day-by-day itinerary. Keep old links working.
export default async function ActivitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ journey?: string }>;
}) {
  const { journey } = await searchParams;
  redirect(journey ? `/journeys/${journey}` : '/journeys');
}
