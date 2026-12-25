import { notFound, redirect } from 'next/navigation';
import NewActivityView from '@/components/features/NewActivityView';
import { loadJourneyParticipants } from '@/lib/journey-data';
import { createClient } from '@/lib/supabase/server';

interface NewActivityPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string }>;
}

export default async function NewActivityPage({
  params,
  searchParams,
}: NewActivityPageProps) {
  const { id } = await params;
  const { date } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: journey }, participants] = await Promise.all([
    supabase
      .from('journeys')
      .select('currency, timezone, start_date, end_date')
      .eq('id', id)
      .single(),
    loadJourneyParticipants(supabase, id),
  ]);
  if (!journey) notFound();

  return (
    <NewActivityView
      journeyId={id}
      currency={journey.currency}
      timezone={journey.timezone}
      tripStart={journey.start_date}
      tripEnd={journey.end_date}
      initialDate={date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined}
      participants={participants}
      currentUserId={user.id}
    />
  );
}
