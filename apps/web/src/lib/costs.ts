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

/** Per-person shares, payments and balances for a trip's split activities. */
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

  const addPaid = (userId: string, amount: number) => {
    if (paidTotals[userId] !== undefined) paidTotals[userId] += amount;
  };
  const addOwed = (userId: string, amount: number) => {
    if (totals[userId] !== undefined) totals[userId] += amount;
  };

  activities.forEach((activity) => {
    if (!activity.estimated_cost) return;
    const payerId = activity.paid_by || activity.user_id;

    if (activity.cost_split_type === 'equal') {
      const splitWith = activity.split_participants || [];
      if (splitWith.length === 0) return;
      const perPerson = activity.estimated_cost / splitWith.length;
      addPaid(payerId, activity.estimated_cost);
      splitWith.forEach((userId) => addOwed(userId, perPerson));
    } else if (activity.cost_split_type === 'individual') {
      const costs = activityCosts.filter((c) => c.activity_id === activity.id);
      addPaid(
        payerId,
        costs.reduce((sum, c) => sum + c.amount, 0),
      );
      costs.forEach((c) => addOwed(c.user_id, c.amount));
    }
    // 'none' split type is not counted
  });

  return participants.map((p) => ({
    userId: p.id,
    name: p.full_name || p.email,
    email: p.email,
    total: totals[p.id],
    paid: paidTotals[p.id],
    balance: paidTotals[p.id] - totals[p.id],
  }));
}
