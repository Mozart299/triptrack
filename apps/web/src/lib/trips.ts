import type { SupabaseClient } from '@supabase/supabase-js';
import { getJourneyTiming } from '@/lib/trip-dates';

export type TripStatus = 'active' | 'upcoming' | 'past';

export interface TripPerson {
  name: string;
  avatarUrl: string | null;
}

export interface TripSummary {
  id: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: string;
  timezone: string | null;
  ownerId: string;
  status: TripStatus;
  /** Days until the trip starts (upcoming trips). */
  daysUntil: number;
  /** 1-based day of the trip today (active trips). */
  dayNumber: number;
  tripLength: number;
  activityCount: number;
  completedCount: number;
  people: TripPerson[];
}

interface TripRow {
  id: string;
  title: string;
  destination: string;
  start_date: string;
  end_date: string;
  currency: string;
  timezone: string | null;
  user_id: string;
  activities: { id: string; completed_at: string | null }[] | null;
  journey_participants:
    | {
        profiles: {
          full_name: string | null;
          email: string | null;
          avatar_url: string | null;
        } | null;
      }[]
    | null;
}

const STATUS_ORDER: Record<TripStatus, number> = {
  active: 0,
  upcoming: 1,
  past: 2,
};

/**
 * Every trip the user can see, with activity progress and travellers.
 * Ordered: happening now, then upcoming (soonest first), then past (latest first).
 */
export async function loadTripSummaries(
  supabase: SupabaseClient,
  now = new Date(),
): Promise<TripSummary[]> {
  const { data, error } = await supabase.from('journeys').select(
    `id, title, destination, start_date, end_date, currency, timezone, user_id,
       activities (id, completed_at),
       journey_participants (profiles:user_id (full_name, email, avatar_url))`,
  );

  if (error) throw error;

  return ((data ?? []) as unknown as TripRow[])
    .map((row) => {
      const timing = getJourneyTiming(row, now);
      const status: TripStatus = timing.isActive
        ? 'active'
        : timing.isCompleted
          ? 'past'
          : 'upcoming';
      const activities = row.activities ?? [];

      return {
        id: row.id,
        title: row.title,
        destination: row.destination,
        startDate: row.start_date,
        endDate: row.end_date,
        currency: row.currency,
        timezone: row.timezone,
        ownerId: row.user_id,
        status,
        daysUntil: timing.daysUntil,
        dayNumber: timing.tripDuration - timing.daysLeft,
        tripLength: timing.tripDuration,
        activityCount: activities.length,
        completedCount: activities.filter((a) => a.completed_at).length,
        people: (row.journey_participants ?? [])
          .map((p) => p.profiles)
          .filter((p): p is NonNullable<typeof p> => p !== null)
          .map((p) => ({
            name: p.full_name || p.email || 'Traveler',
            avatarUrl: p.avatar_url,
          })),
      };
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        (a.status === 'past'
          ? b.startDate.localeCompare(a.startDate)
          : a.startDate.localeCompare(b.startDate)),
    );
}
