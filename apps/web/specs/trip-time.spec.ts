import { getJourneyTiming } from '../src/lib/trip-dates';
import {
  fromTripInputValue,
  timezoneLabel,
  toTripInputValue,
  tripDayKey,
} from '../src/lib/trip-time';

describe('trip time', () => {
  it('reads and shows clock times in the trip timezone', () => {
    const instant = fromTripInputValue('2026-07-02T09:00', 'Europe/Lisbon');
    expect(instant).toBe('2026-07-02T08:00:00.000Z');
    expect(toTripInputValue(instant, 'Europe/Lisbon')).toBe('2026-07-02T09:00');
  });

  it('follows daylight saving', () => {
    expect(fromTripInputValue('2026-01-02T09:00', 'America/New_York')).toBe(
      '2026-01-02T14:00:00.000Z',
    );
    expect(fromTripInputValue('2026-07-02T09:00', 'America/New_York')).toBe(
      '2026-07-02T13:00:00.000Z',
    );
  });

  it('puts an instant on the right day at the destination', () => {
    const instant = '2026-06-01T22:30:00Z';
    expect(tripDayKey(instant, 'Africa/Kampala')).toBe('2026-06-02');
    expect(tripDayKey(instant, 'America/New_York')).toBe('2026-06-01');
  });

  it('starts the trip at midnight at the destination', () => {
    const trip = { start_date: '2026-06-02', end_date: '2026-06-05' };
    const now = new Date('2026-06-01T22:30:00Z');
    expect(
      getJourneyTiming({ ...trip, timezone: 'Africa/Kampala' }, now).isActive,
    ).toBe(true);
    expect(
      getJourneyTiming({ ...trip, timezone: 'America/New_York' }, now),
    ).toMatchObject({ isActive: false, daysUntil: 1 });
  });

  it('labels timezones by city', () => {
    expect(timezoneLabel('America/New_York')).toBe('New York (America)');
    expect(timezoneLabel('UTC')).toBe('UTC');
  });
});
