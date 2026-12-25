import { calculateTotals, getActivityCost } from '../src/lib/costs';
import type { ActivityCostEntry } from '../src/lib/journey-data';
import type { Activity, Profile } from '../src/types';

const person = (id: string) =>
  ({ id, full_name: id, email: `${id}@example.com` }) as Profile;

const activity = (overrides: Partial<Activity> = {}) =>
  ({
    id: 'activity',
    user_id: 'ann',
    paid_by: 'ann',
    estimated_cost: 300,
    cost_split_type: 'equal',
    split_participants: ['ann', 'ben', 'cat'],
    ...overrides,
  }) as Activity;

const cost = (user_id: string, amount: number) =>
  ({ activity_id: 'activity', user_id, amount }) as ActivityCostEntry;

const balances = (totals: ReturnType<typeof calculateTotals>) =>
  Object.fromEntries(totals.map((t) => [t.userId, t.balance]));

describe('calculateTotals', () => {
  it('splits a cost equally', () => {
    const totals = calculateTotals(
      [activity()],
      [],
      ['ann', 'ben', 'cat'].map(person),
    );
    expect(balances(totals)).toEqual({ ann: 200, ben: -100, cat: -100 });
  });

  it.each(['ann', 'ben'])('still balances after %s is removed', (removed) => {
    const totals = calculateTotals(
      [activity()],
      [],
      ['ann', 'ben', 'cat'].filter((id) => id !== removed).map(person),
    );
    expect(balances(totals)).toEqual({ ann: 200, ben: -100, cat: -100 });
    expect(totals.find((t) => t.userId === removed)?.name).toBe(
      'Former traveler',
    );
  });

  it('counts individual costs when there is no estimate', () => {
    const totals = calculateTotals(
      [activity({ estimated_cost: null, cost_split_type: 'individual' })],
      [cost('ann', 20), cost('ben', 50)],
      ['ann', 'ben'].map(person),
    );
    expect(balances(totals)).toEqual({ ann: 50, ben: -50 });
  });

  it('ignores costs that are not split', () => {
    const totals = calculateTotals(
      [activity({ cost_split_type: 'none', paid_by: 'gone' })],
      [],
      [person('ann')],
    );
    expect(balances(totals)).toEqual({ ann: 0 });
  });
});

describe('getActivityCost', () => {
  it('falls back to the sum of individual costs', () => {
    expect(
      getActivityCost(
        activity({ estimated_cost: null, cost_split_type: 'individual' }),
        [cost('ann', 0.1), cost('ben', 0.2)],
      ),
    ).toBe(0.3);
  });
});
