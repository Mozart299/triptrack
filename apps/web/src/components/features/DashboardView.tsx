import Link from 'next/link';
import { ArrowRight, CalendarDays, MapPin, Plane, Plus } from 'lucide-react';
import MoneySummary from '@/components/features/MoneySummary';
import PendingInvites from '@/components/features/PendingInvites';
import TodayPlan from '@/components/features/TodayPlan';
import TripCard, {
  formatTripDates,
  tripStatusLabel,
} from '@/components/features/TripCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { ActivityCostEntry, MyInvite } from '@/lib/journey-data';
import type { TripSummary } from '@/lib/trips';
import type { Activity, Profile, Settlement } from '@/types';

export interface FeaturedTripData {
  trip: TripSummary;
  activities: Activity[];
  activityCosts: ActivityCostEntry[];
  participants: Profile[];
  settlements: Settlement[];
  manageableIds: string[];
}

interface DashboardViewProps {
  userName: string;
  currentUserId: string;
  invites: MyInvite[];
  featured: FeaturedTripData | null;
  otherTrips: TripSummary[];
}

const MAX_OTHER_TRIPS = 3;

export default function DashboardView({
  userName,
  currentUserId,
  invites,
  featured,
  otherTrips,
}: DashboardViewProps) {
  const firstName = userName.split(' ')[0];

  return (
    <div className="container-app space-y-8 py-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Hi, {firstName}
          </h1>
          <p className="mt-1 text-muted-foreground">
            {featured
              ? featured.trip.status === 'active'
                ? `You're on day ${featured.trip.dayNumber} of ${featured.trip.title}.`
                : `${featured.trip.title} starts ${featured.trip.daysUntil === 1 ? 'tomorrow' : `in ${featured.trip.daysUntil} days`}.`
              : 'Where are you heading next?'}
          </p>
        </div>
        <Button asChild size="lg" className="shrink-0">
          <Link href="/journeys/new">
            <Plus className="size-4" />
            <span className="hidden sm:inline">New trip</span>
            <span className="sm:hidden">New</span>
          </Link>
        </Button>
      </div>

      <PendingInvites invites={invites} />

      {featured ? (
        <>
          <FeaturedTripCard trip={featured.trip} />

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">
                  {featured.trip.status === 'active'
                    ? "Today's plan"
                    : 'First on the plan'}
                </CardTitle>
                <CardAction>
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/journeys/${featured.trip.id}`}>
                      Full itinerary
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                <TodayPlan
                  journeyId={featured.trip.id}
                  currency={featured.trip.currency}
                  timezone={featured.trip.timezone}
                  activities={featured.activities}
                  activityCosts={featured.activityCosts}
                  manageableIds={featured.manageableIds}
                  mode={featured.trip.status === 'active' ? 'today' : 'next'}
                />
              </CardContent>
            </Card>

            <MoneySummary
              journeyId={featured.trip.id}
              currency={featured.trip.currency}
              currentUserId={currentUserId}
              activities={featured.activities}
              activityCosts={featured.activityCosts}
              participants={featured.participants}
              settlements={featured.settlements}
            />
          </div>
        </>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center py-14 text-center">
            <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Plane className="size-6" />
            </div>
            <h2 className="text-lg font-semibold">No trip coming up</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Plan your next trip day by day, split costs, and invite the people
              you&apos;re travelling with.
            </p>
            <Button asChild className="mt-6">
              <Link href="/journeys/new">
                <Plus className="size-4" />
                Plan a trip
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {otherTrips.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground">
              {featured ? 'Your other trips' : 'Your trips'}
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/journeys">
                All trips
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {otherTrips.slice(0, MAX_OTHER_TRIPS).map((trip) => (
              <TripCard key={trip.id} trip={trip} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function FeaturedTripCard({ trip }: { trip: TripSummary }) {
  const progress =
    trip.activityCount > 0
      ? Math.round((trip.completedCount / trip.activityCount) * 100)
      : 0;

  return (
    <Card className="border-primary/20 bg-primary text-primary-foreground">
      <CardContent className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 space-y-3">
          <Badge className="bg-white/15 text-primary-foreground">
            {trip.status === 'active' ? 'Happening now' : 'Next trip'}
          </Badge>
          <div>
            <h2 className="truncate text-2xl font-semibold">{trip.title}</h2>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-primary-foreground/80">
              <span className="flex items-center gap-1.5">
                <MapPin className="size-3.5" />
                {trip.destination}
              </span>
              <span className="flex items-center gap-1.5">
                <CalendarDays className="size-3.5" />
                {formatTripDates(trip.startDate, trip.endDate)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 md:w-72">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-primary-foreground/70">
                {trip.status === 'active' ? 'Progress' : 'Countdown'}
              </p>
              <p className="mt-0.5 text-lg font-semibold">
                {tripStatusLabel(trip)}
              </p>
            </div>
            <div>
              <p className="text-xs text-primary-foreground/70">Activities</p>
              <p className="mt-0.5 text-lg font-semibold">
                {trip.completedCount}/{trip.activityCount} done
              </p>
            </div>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-white/20"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Activities done"
          >
            <div
              className="h-full rounded-full bg-white"
              style={{ width: `${progress}%` }}
            />
          </div>
          <Button asChild variant="secondary">
            <Link href={`/journeys/${trip.id}`}>
              Open trip
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
