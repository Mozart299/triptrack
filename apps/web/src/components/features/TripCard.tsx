import Link from 'next/link';
import { format } from 'date-fns';
import { CalendarDays, MapPin } from 'lucide-react';
import { parseDateOnly } from '@/lib/trip-dates';
import type { TripSummary } from '@/lib/trips';
import { cn } from '@/lib/utils';
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

const MAX_AVATARS = 4;

export function formatTripDates(startDate: string, endDate: string) {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  if (sameMonth) return `${format(start, 'd')}–${format(end, 'd MMM yyyy')}`;
  if (sameYear)
    return `${format(start, 'd MMM')} – ${format(end, 'd MMM yyyy')}`;
  return `${format(start, 'd MMM yyyy')} – ${format(end, 'd MMM yyyy')}`;
}

export function tripStatusLabel(trip: TripSummary) {
  if (trip.status === 'active') {
    return `Day ${trip.dayNumber} of ${trip.tripLength}`;
  }
  if (trip.status === 'upcoming') {
    if (trip.daysUntil === 1) return 'Starts tomorrow';
    return `In ${trip.daysUntil} days`;
  }
  return 'Past trip';
}

export default function TripCard({ trip }: { trip: TripSummary }) {
  const progress =
    trip.activityCount > 0
      ? Math.round((trip.completedCount / trip.activityCount) * 100)
      : 0;
  const extraPeople = trip.people.length - MAX_AVATARS;

  return (
    <Link
      href={`/journeys/${trip.id}`}
      className="group block min-w-0 rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <Card
        className={cn(
          'h-full transition-colors group-hover:border-primary/40 group-hover:bg-accent/30',
          trip.status === 'past' && 'opacity-80',
        )}
      >
        <CardContent className="flex h-full flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold">{trip.title}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="size-3.5 shrink-0" />
                <span className="truncate">{trip.destination}</span>
              </p>
            </div>
            <Badge
              variant={trip.status === 'active' ? 'default' : 'outline'}
              className={cn(
                'shrink-0',
                trip.status === 'past' && 'text-muted-foreground',
              )}
            >
              {tripStatusLabel(trip)}
            </Badge>
          </div>

          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="size-3.5 shrink-0" />
            {formatTripDates(trip.startDate, trip.endDate)}
          </p>

          <div className="mt-auto space-y-3">
            <div>
              <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                <span>
                  {trip.activityCount === 0
                    ? 'No activities yet'
                    : `${trip.completedCount} of ${trip.activityCount} activities done`}
                </span>
                {trip.activityCount > 0 && <span>{progress}%</span>}
              </div>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Activities done"
              >
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {trip.people.length > 0 && (
              <div className="flex items-center gap-2">
                <AvatarGroup>
                  {trip.people.slice(0, MAX_AVATARS).map((person, index) => (
                    <Avatar key={index} className="size-7" title={person.name}>
                      {person.avatarUrl && (
                        <AvatarImage src={person.avatarUrl} alt={person.name} />
                      )}
                      <AvatarFallback className="text-[0.65rem] font-semibold">
                        {person.name[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  ))}
                  {extraPeople > 0 && (
                    <AvatarGroupCount className="size-7 text-[0.65rem]">
                      +{extraPeople}
                    </AvatarGroupCount>
                  )}
                </AvatarGroup>
                <span className="text-xs text-muted-foreground">
                  {trip.people.length === 1
                    ? '1 traveller'
                    : `${trip.people.length} travellers`}
                </span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
