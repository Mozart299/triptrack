import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';

/**
 * Activity times belong to the trip's timezone, whoever is looking. Older trips
 * without one (`null`) fall back to the timezone of the machine running this.
 */
export type TripTimezone = string | null;

const DAY_KEY = 'yyyy-MM-dd';

/** An instant as a date that date-fns formats in the trip's timezone. */
export function toTripTime(
  instant: string | number | Date,
  timezone: TripTimezone,
): Date {
  const time = new Date(instant).getTime();
  return timezone ? new TZDate(time, timezone) : new Date(time);
}

/** The trip-local calendar day (`yyyy-MM-dd`) of an instant. */
export function tripDayKey(
  instant: string | number | Date,
  timezone: TripTimezone,
): string {
  return format(toTripTime(instant, timezone), DAY_KEY);
}

/** An instant as a `yyyy-MM-ddTHH:mm` form value in the trip's timezone. */
export function toTripInputValue(
  instant: string | null,
  timezone: TripTimezone,
): string {
  if (!instant) return '';
  return format(toTripTime(instant, timezone), "yyyy-MM-dd'T'HH:mm");
}

/** Reads a `yyyy-MM-ddTHH:mm` form value as trip-local time; returns a UTC ISO string. */
export function fromTripInputValue(
  value: string,
  timezone: TripTimezone,
): string {
  const [year, month, day, hour, minute] = value.split(/\D/).map(Number);
  const date = timezone
    ? new TZDate(year, month - 1, day, hour, minute, timezone)
    : new Date(year, month - 1, day, hour, minute);
  return new Date(date.getTime()).toISOString();
}

export function browserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** `Europe/Lisbon` → `Lisbon (Europe)`, so typing a city finds it. */
export function timezoneLabel(timezone: string): string {
  const [region, ...rest] = timezone.replace(/_/g, ' ').split('/');
  if (rest.length === 0) return region;
  return `${rest.reverse().join(', ')} (${region})`;
}

/** Every timezone, sorted by city. `current` is included even if unlisted. */
export function listTimezones(current?: string): string[] {
  const zones = new Set(['UTC', ...Intl.supportedValuesOf('timeZone')]);
  if (current) zones.add(current);
  return [...zones].sort((a, b) =>
    timezoneLabel(a).localeCompare(timezoneLabel(b)),
  );
}
