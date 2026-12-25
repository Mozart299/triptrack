'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  isAfter,
} from 'date-fns';
import { Plus } from 'lucide-react';
import { parseDateValue } from '@/components/features/DatePicker';
import ItineraryItem from '@/components/features/ItineraryItem';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { ActivityCostEntry } from '@/lib/journey-data';
import { tripDayKey } from '@/lib/trip-time';
import { cn } from '@/lib/utils';
import type { Activity } from '@/types';

interface JourneyItineraryProps {
  journeyId: string;
  startDate: string;
  endDate: string;
  currency: string;
  timezone: string | null;
  activities: Activity[];
  activityCosts: ActivityCostEntry[];
  /** IDs of activities the current user may change. */
  manageableIds: string[];
}

interface DaySection {
  key: string;
  date: Date | null;
  activities: Activity[];
}

const DAY_KEY = 'yyyy-MM-dd';
const subscribeNoop = () => () => undefined;

/** Groups activities into one section per trip day (in the trip's timezone). */
function buildSections(
  activities: Activity[],
  startDate: string,
  endDate: string,
  timezone: string | null,
): DaySection[] {
  const byDay = new Map<string, Activity[]>();
  const unscheduled: Activity[] = [];

  for (const activity of activities) {
    if (!activity.scheduled_at) {
      unscheduled.push(activity);
      continue;
    }
    const key = tripDayKey(activity.scheduled_at, timezone);
    byDay.set(key, [...(byDay.get(key) ?? []), activity]);
  }

  const start = parseDateValue(startDate);
  const end = parseDateValue(endDate);
  const tripDays =
    start && end && !isAfter(start, end)
      ? eachDayOfInterval({ start, end })
      : [];

  // Every trip day, plus any day outside the trip that has activities.
  const keys = new Set([
    ...tripDays.map((day) => format(day, DAY_KEY)),
    ...byDay.keys(),
  ]);

  const sections: DaySection[] = [...keys].sort().map((key) => ({
    key,
    date: parseDateValue(key) ?? null,
    activities: (byDay.get(key) ?? []).sort((a, b) =>
      (a.scheduled_at ?? '').localeCompare(b.scheduled_at ?? ''),
    ),
  }));

  if (unscheduled.length > 0) {
    sections.push({ key: 'unscheduled', date: null, activities: unscheduled });
  }
  return sections;
}

export default function JourneyItinerary({
  journeyId,
  startDate,
  endDate,
  currency,
  timezone,
  activities,
  activityCosts,
  manageableIds,
}: JourneyItineraryProps) {
  // Trips without a timezone use the viewer's, so render in the browser.
  const isBrowser = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  if (!isBrowser) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  const now = new Date();
  const todayKey = tripDayKey(now, timezone);
  const tripStart = parseDateValue(startDate);
  const sections = buildSections(activities, startDate, endDate, timezone);
  const tripIsOn = sections.some((section) => section.key === todayKey);
  const manageable = new Set(manageableIds);

  return (
    <div className="space-y-6">
      {tripIsOn && (
        <a
          href={`#day-${todayKey}`}
          className="inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Jump to today
        </a>
      )}

      {sections.map((section) => {
        const isToday = section.key === todayKey;
        const isPast = section.date !== null && section.key < todayKey;
        const dayNumber =
          section.date && tripStart
            ? differenceInCalendarDays(section.date, tripStart) + 1
            : null;
        const withinTrip =
          dayNumber !== null &&
          section.key >= startDate &&
          section.key <= endDate;

        return (
          <section
            key={section.key}
            id={`day-${section.key}`}
            className={cn(
              'scroll-mt-24',
              isToday && 'rounded-xl border-2 border-primary/40 p-3 -mx-3',
            )}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3
                className={cn(
                  'flex items-center gap-2 text-sm font-semibold',
                  isPast && 'text-muted-foreground',
                )}
              >
                {section.date ? (
                  <>
                    {withinTrip && <span>Day {dayNumber}</span>}
                    <span
                      className={cn(
                        withinTrip && 'font-normal text-muted-foreground',
                      )}
                    >
                      {format(section.date, 'EEE, d MMM')}
                    </span>
                  </>
                ) : (
                  'Unscheduled'
                )}
                {isToday && <Badge>Today</Badge>}
              </h3>
              {section.date && (
                <Button asChild variant="ghost" size="sm">
                  <Link
                    href={`/journeys/${journeyId}/activities/new?date=${section.key}`}
                  >
                    <Plus className="size-3.5" />
                    Add
                  </Link>
                </Button>
              )}
            </div>

            {section.activities.length > 0 ? (
              <ul className="space-y-2">
                {section.activities.map((activity) => (
                  <ItineraryItem
                    key={activity.id}
                    activity={activity}
                    journeyId={journeyId}
                    currency={currency}
                    timezone={timezone}
                    costs={activityCosts.filter(
                      (c) => c.activity_id === activity.id,
                    )}
                    canManage={manageable.has(activity.id)}
                    now={now}
                  />
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
                Nothing planned yet
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
