import { formatCurrency } from '@/lib/currency';
import type { ActivityCostEntry } from '@/lib/journey-data';
import { Activity, Profile } from '@/types';

interface ParticipantTotal {
  userId: string;
  name: string;
  email: string;
  total: number;
  paid: number;
  balance: number;
}

interface JourneyParticipantCostSummaryProps {
  activities: Activity[];
  activityCosts: ActivityCostEntry[];
  participants: Profile[];
  currency: string;
}

function calculateTotals(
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

export default function JourneyParticipantCostSummary({
  activities,
  activityCosts,
  participants,
  currency,
}: JourneyParticipantCostSummaryProps) {
  const participantTotals = calculateTotals(
    activities,
    activityCosts,
    participants,
  );

  if (participantTotals.length === 0) {
    return null;
  }

  const grandTotal = participantTotals.reduce((sum, p) => sum + p.total, 0);
  const settlements = participantTotals.filter(
    (participant) => Math.abs(participant.balance) > 0.01,
  );

  return (
    <div className="space-y-3">
      <h3 className="text-sm sm:text-base font-semibold">
        Cost Per Participant
      </h3>
      <div className="space-y-2">
        {participantTotals.map((participant) => (
          <div
            key={participant.userId}
            className="flex min-h-[44px] items-center justify-between border-b py-3 px-2 sm:px-3"
          >
            <div className="flex-1 min-w-0 pr-3">
              <p className="truncate text-sm font-medium">{participant.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {participant.email}
              </p>
            </div>
            <div className="shrink-0 text-sm font-semibold sm:text-base">
              {formatCurrency(participant.total, currency)}
            </div>
          </div>
        ))}
      </div>
      {participantTotals.length > 1 && (
        <div className="flex min-h-[44px] items-center justify-between border-t-2 px-2 pt-3 sm:px-3">
          <p className="text-sm font-bold sm:text-base">Total</p>
          <p className="shrink-0 text-sm font-bold text-primary sm:text-base">
            {formatCurrency(grandTotal, currency)}
          </p>
        </div>
      )}
      {settlements.length > 0 && (
        <div className="rounded-lg bg-muted/40 p-3">
          <h4 className="text-sm font-semibold">Estimated Balances</h4>
          <p className="mt-1 text-xs text-muted-foreground">
            Based on each activity's selected payer.
          </p>
          <div className="mt-3 space-y-2">
            {settlements.map((participant) => (
              <div
                key={participant.userId}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="min-w-0 truncate">{participant.name}</span>
                <span
                  className={
                    participant.balance > 0
                      ? 'font-semibold text-emerald-700'
                      : 'font-semibold text-amber-700'
                  }
                >
                  {participant.balance > 0 ? 'gets back ' : 'owes '}
                  {formatCurrency(Math.abs(participant.balance), currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
