import {
  calculateTotals,
  getActivityCost,
  suggestTransfers,
} from '../src/lib/costs';
import type { ActivityCostEntry } from '../src/lib/journey-data';
import type { Activity, Profile, Settlement } from '../src/types';

const person = (id: string) =>
  ({ id, full_name: id, email: `${id}@example.com` }) as Profile;

const activity = (overrides: Partial<Activity> = {}) =>
  ({
    id: 'activity',
    user_id: 'ann',
    paid_by: 'ann',
    estimated_cost: 300,
    cost_split_type: 'equal',
    cost_paid: true,
    split_participants: ['ann', 'ben', 'cat'],
    ...overrides,
  }) as Activity;

const cost = (user_id: string, amount: number) =>
  ({ activity_id: 'activity', user_id, amount }) as ActivityCostEntry;

const repayment = (from_user: string, to_user: string, amount: number) =>
  ({ from_user, to_user, amount }) as Settlement;

const everyone = ['ann', 'ben', 'cat'].map(person);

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

describe('paid and unpaid costs', () => {
  it('shows unpaid costs as planned, not as debts', () => {
    const totals = calculateTotals(
      [activity({ cost_paid: false })],
      [],
      everyone,
    );
    expect(balances(totals)).toEqual({ ann: 0, ben: 0, cat: 0 });
    expect(totals.map((t) => t.planned)).toEqual([100, 100, 100]);
    expect(totals.map((t) => t.paid)).toEqual([0, 0, 0]);
  });

  it('splits uneven amounts without losing a cent', () => {
    const totals = calculateTotals(
      [activity({ estimated_cost: 100 })],
      [],
      everyone,
    );
    expect(totals.map((t) => t.total)).toEqual([33.34, 33.33, 33.33]);
    expect(balances(totals)).toEqual({ ann: 66.66, ben: -33.33, cat: -33.33 });
  });
});

describe('settling up', () => {
  it('suggests payments that clear every balance once recorded', () => {
    const activities = [
      activity({ estimated_cost: 100 }),
      activity({ estimated_cost: 50, paid_by: 'ben' }),
    ];
    const transfers = suggestTransfers(
      calculateTotals(activities, [], everyone),
    );
    expect(transfers.length).toBeGreaterThan(0);

    const after = calculateTotals(
      activities,
      [],
      everyone,
      transfers.map((t) => repayment(t.from, t.to, t.amount)),
    );
    expect(balances(after)).toEqual({ ann: 0, ben: 0, cat: 0 });
    expect(suggestTransfers(after)).toEqual([]);
  });

  it('reduces a debt by a partial repayment', () => {
    const totals = calculateTotals([activity()], [], everyone, [
      repayment('ben', 'ann', 40),
    ]);
    expect(balances(totals)).toEqual({ ann: 160, ben: -60, cat: -100 });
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
