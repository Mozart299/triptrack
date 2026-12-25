'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { CalendarCheck, Plus } from 'lucide-react';
import ItineraryItem from '@/components/features/ItineraryItem';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { ActivityCostEntry } from '@/lib/journey-data';
import { tripDayKey } from '@/lib/trip-time';
import type { Activity } from '@/types';

interface TodayPlanProps {
  journeyId: string;
  currency: string;
  timezone: string | null;
  activities: Activity[];
  activityCosts: ActivityCostEntry[];
  manageableIds: string[];
  /** 'today': today's activities. 'next': the first upcoming ones (trip not started). */
  mode: 'today' | 'next';
}

const NEXT_LIMIT = 4;
const subscribeNoop = () => () => undefined;

export default function TodayPlan({
  journeyId,
  currency,
  timezone,
  activities,
  activityCosts,
  manageableIds,
  mode,
}: TodayPlanProps) {
  // Trips without a timezone use the viewer's, so this renders in the browser.
  const isBrowser = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  if (!isBrowser) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  const now = new Date();
  const todayKey = tripDayKey(now, timezone);
  const scheduled = activities
    .filter((a) => a.scheduled_at)
    .sort((a, b) => (a.scheduled_at ?? '').localeCompare(b.scheduled_at ?? ''));

  const shown =
    mode === 'today'
      ? scheduled.filter(
          (a) => tripDayKey(a.scheduled_at as string, timezone) === todayKey,
        )
      : scheduled.slice(0, NEXT_LIMIT);
  const manageable = new Set(manageableIds);

  if (shown.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-lg border border-dashed px-4 py-8 text-center">
        <CalendarCheck className="mb-2 size-6 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          {mode === 'today'
            ? 'Nothing planned for today.'
            : 'No activities planned yet.'}
        </p>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link
            href={`/journeys/${journeyId}/activities/new${mode === 'today' ? `?date=${todayKey}` : ''}`}
          >
            <Plus className="size-3.5" />
            Add an activity
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {shown.map((activity) => (
        <ItineraryItem
          key={activity.id}
          activity={activity}
          journeyId={journeyId}
          currency={currency}
          timezone={timezone}
          costs={activityCosts.filter((c) => c.activity_id === activity.id)}
          canManage={manageable.has(activity.id)}
          now={now}
        />
      ))}
    </ul>
  );
}
