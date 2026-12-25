import type { ActivityCostEntry } from '@/lib/journey-data';
import type { Activity, Profile } from '@/types';

export interface ParticipantTotal {
  userId: string;
  name: string;
  email: string;
  /** What this person's share of the costs comes to. */
  total: number;
  /** What this person paid for. */
  paid: number;
  /** Positive: they are owed money. Negative: they owe money. */
  balance: number;
}

type CostAmount = Pick<ActivityCostEntry, 'amount'>;

export function sumCosts(costs: CostAmount[]): number {
  // Round away floating point noise (0.1 + 0.2).
  return Math.round(costs.reduce((sum, c) => sum + c.amount, 0) * 100) / 100;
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

/**
 * Per-person shares, payments and balances for a trip's split activities.
 * People removed from the trip stay in the result while costs still involve
 * them, so balances always add up to zero.
 */
export function calculateTotals(
  activities: Activity[],
  activityCosts: ActivityCostEntry[],
  participants: Profile[],
): ParticipantTotal[] {
  const totals: Record<string, number> = {};
  const paidTotals: Record<string, number> = {};
  participants.forEach((p) => {
    totals[p.id] = 0;
    paidTotals[p.id] = 0;
  });

  const former: Profile[] = [];

  const ensurePerson = (userId: string) => {
    if (totals[userId] !== undefined) return;
    totals[userId] = 0;
    paidTotals[userId] = 0;
    former.push(formerParticipant(userId));
  };
  const addPaid = (userId: string, amount: number) => {
    ensurePerson(userId);
    paidTotals[userId] += amount;
  };
  const addOwed = (userId: string, amount: number) => {
    ensurePerson(userId);
    totals[userId] += amount;
  };

  activities.forEach((activity) => {
    const payerId = activity.paid_by || activity.user_id;

    if (activity.cost_split_type === 'equal') {
      const splitWith = activity.split_participants || [];
      if (!activity.estimated_cost || splitWith.length === 0) return;
      const perPerson = activity.estimated_cost / splitWith.length;
      addPaid(payerId, activity.estimated_cost);
      splitWith.forEach((userId) => addOwed(userId, perPerson));
    } else if (activity.cost_split_type === 'individual') {
      const costs = activityCosts.filter((c) => c.activity_id === activity.id);
      if (costs.length === 0) return;
      addPaid(payerId, sumCosts(costs));
      costs.forEach((c) => addOwed(c.user_id, c.amount));
    }
    // 'none' split type is not counted
  });

  return [...participants, ...former].map((p) => ({
    userId: p.id,
    name: p.full_name || p.email,
    email: p.email,
    total: totals[p.id],
    paid: paidTotals[p.id],
    balance: paidTotals[p.id] - totals[p.id],
  }));
}
