import { notFound, redirect } from 'next/navigation';
import NewActivityView from '@/components/features/NewActivityView';
import { loadJourneyParticipants } from '@/lib/journey-data';
import { createClient } from '@/lib/supabase/server';

interface NewActivityPageProps {
  params: Promise<{ id: string }>;
}

export default async function NewActivityPage({
  params,
}: NewActivityPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: journey }, participants] = await Promise.all([
    supabase
      .from('journeys')
      .select('currency, start_date, end_date')
      .eq('id', id)
      .single(),
    loadJourneyParticipants(supabase, id),
  ]);
  if (!journey) notFound();

  return (
    <NewActivityView
      journeyId={id}
      currency={journey.currency}
      tripStart={journey.start_date}
      tripEnd={journey.end_date}
      participants={participants}
      currentUserId={user.id}
    />
  );
}
