import type { ActivityCostEntry } from '@/lib/journey-data';
import type { Activity, Profile, Settlement } from '@/types';

export interface ParticipantTotal {
  userId: string;
  name: string;
  email: string;
  /** This person's share of paid costs. */
  total: number;
  /** This person's share of costs nobody has paid yet. Doesn't affect the balance. */
  planned: number;
  /** What this person paid for. */
  paid: number;
  /** Repayments made to other travelers, minus repayments received. */
  repaid: number;
  /** Positive: they are owed money. Negative: they owe money. */
  balance: number;
}

/** A repayment that would help clear the balances. */
export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

type CostAmount = Pick<ActivityCostEntry, 'amount'>;

/** Rounds away floating point noise (0.1 + 0.2). */
function roundToCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function sumCosts(costs: CostAmount[]): number {
  return roundToCents(costs.reduce((sum, c) => sum + c.amount, 0));
}

/** An activity's cost. Older individual splits may have no estimate, only per-person amounts. */
export function getActivityCost(
  activity: Pick<Activity, 'estimated_cost' | 'cost_split_type'>,
  costs: CostAmount[],
): number {
  if (activity.estimated_cost) return activity.estimated_cost;
  return activity.cost_split_type === 'individual' ? sumCosts(costs) : 0;
}

/** Stand-in for someone removed from the trip, whose profile is no longer readable. */
export function formerParticipant(id: string): Profile {
  return {
    id,
    email: '',
    full_name: 'Former traveler',
    avatar_url: null,
    created_at: '',
    updated_at: '',
  };
}

function createTotal(person: Profile): ParticipantTotal {
  return {
    userId: person.id,
    name: person.full_name || person.email,
    email: person.email,
    total: 0,
    planned: 0,
    paid: 0,
    repaid: 0,
    balance: 0,
  };
}

/** Each person's part of an activity's cost. Unsplit costs have none. */
function getShares(
  activity: Activity,
  activityCosts: ActivityCostEntry[],
): { userId: string; amount: number }[] {
  if (activity.cost_split_type === 'individual') {
    return activityCosts
      .filter((c) => c.activity_id === activity.id)
      .map((c) => ({ userId: c.user_id, amount: c.amount }));
  }

  const splitWith = activity.split_participants || [];
  if (
    activity.cost_split_type !== 'equal' ||
    !activity.estimated_cost ||
    splitWith.length === 0
  ) {
    return [];
  }

  // Split in whole cents; the first people take any leftover cent, so the
  // shares always add up to the cost.
  const cents = Math.round(activity.estimated_cost * 100);
  const base = Math.floor(cents / splitWith.length);
  const leftover = cents % splitWith.length;
  return splitWith.map((userId, i) => ({
    userId,
    amount: (base + (i < leftover ? 1 : 0)) / 100,
  }));
}

/**
 * Per-person shares, payments and balances for a trip's split activities.
 * Only activities marked as paid create debts; repayments reduce them.
 * People removed from the trip stay in the result while costs still involve
 * them, so balances always add up to zero.
 */
export function calculateTotals(
  activities: Activity[],
  activityCosts: ActivityCostEntry[],
  participants: Profile[],
  settlements: Settlement[] = [],
): ParticipantTotal[] {
  const people = new Map<string, ParticipantTotal>();

  const getPerson = (userId: string): ParticipantTotal => {
    let person = people.get(userId);
    if (!person) {
      person = createTotal(formerParticipant(userId));
      people.set(userId, person);
    }
    return person;
  };
  participants.forEach((p) => people.set(p.id, createTotal(p)));

  activities.forEach((activity) => {
    const shares = getShares(activity, activityCosts);
    if (shares.length === 0) return;

    shares.forEach(({ userId, amount }) => {
      const person = getPerson(userId);
      if (activity.cost_paid) person.total += amount;
      else person.planned += amount;
    });
    if (activity.cost_paid) {
      getPerson(activity.paid_by || activity.user_id).paid += sumCosts(shares);
    }
  });

  settlements.forEach((s) => {
    getPerson(s.from_user).repaid += s.amount;
    getPerson(s.to_user).repaid -= s.amount;
  });

  return [...people.values()].map((p) => {
    const total = roundToCents(p.total);
    const paid = roundToCents(p.paid);
    const repaid = roundToCents(p.repaid);
    return {
      ...p,
      total,
      paid,
      repaid,
      planned: roundToCents(p.planned),
      balance: roundToCents(paid + repaid - total),
    };
  });
}

/** The payments that clear all balances, matching the largest debts and credits first. */
export function suggestTransfers(totals: ParticipantTotal[]): Transfer[] {
  const toCents = (amount: number) => Math.round(amount * 100);
  const debtors = totals
    .filter((t) => t.balance < 0)
    .map((t) => ({ id: t.userId, cents: -toCents(t.balance) }))
    .sort((a, b) => b.cents - a.cents);
  const creditors = totals
    .filter((t) => t.balance > 0)
    .map((t) => ({ id: t.userId, cents: toCents(t.balance) }))
    .sort((a, b) => b.cents - a.cents);

  const transfers: Transfer[] = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const cents = Math.min(debtors[d].cents, creditors[c].cents);
    transfers.push({
      from: debtors[d].id,
      to: creditors[c].id,
      amount: cents / 100,
    });
    debtors[d].cents -= cents;
    creditors[c].cents -= cents;
    if (debtors[d].cents === 0) d++;
    if (creditors[c].cents === 0) c++;
  }
  return transfers;
}
