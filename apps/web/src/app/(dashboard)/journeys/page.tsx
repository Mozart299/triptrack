import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Plane, Plus } from 'lucide-react';
import TripCard from '@/components/features/TripCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { createClient } from '@/lib/supabase/server';
import { loadTripSummaries, type TripStatus } from '@/lib/trips';

const SECTIONS: { status: TripStatus; title: string }[] = [
  { status: 'active', title: 'Happening now' },
  { status: 'upcoming', title: 'Upcoming' },
  { status: 'past', title: 'Past trips' },
];

export default async function TripsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const trips = await loadTripSummaries(supabase);

  return (
    <div className="container-app py-8">
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Trips</h1>
          <p className="mt-1 text-muted-foreground">
            Every trip you're planning or part of
          </p>
        </div>
        <Button asChild size="lg" className="shrink-0">
          <Link href="/journeys/new">
            <Plus className="size-4" />
            New trip
          </Link>
        </Button>
      </div>

      {trips.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-14 text-center">
            <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Plane className="size-6" />
            </div>
            <h2 className="text-lg font-semibold">No trips yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Create a trip, add the plan day by day, and invite the people
              you're travelling with.
            </p>
            <Button asChild className="mt-6">
              <Link href="/journeys/new">
                <Plus className="size-4" />
                Plan your first trip
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-10">
          {SECTIONS.map(({ status, title }) => {
            const sectionTrips = trips.filter((t) => t.status === status);
            if (sectionTrips.length === 0) return null;
            return (
              <section key={status}>
                <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
                  {title}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {sectionTrips.map((trip) => (
                    <TripCard key={trip.id} trip={trip} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
