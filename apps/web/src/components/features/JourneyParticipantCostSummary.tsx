import { formatCurrency } from '@/lib/currency';
import SettleUp from '@/components/features/SettleUp';
import { calculateTotals, suggestTransfers } from '@/lib/costs';
import type { ActivityCostEntry } from '@/lib/journey-data';
import { Activity, Profile, Settlement } from '@/types';

interface JourneyParticipantCostSummaryProps {
  activities: Activity[];
  activityCosts: ActivityCostEntry[];
  participants: Profile[];
  settlements: Settlement[];
  currency: string;
  journeyId: string;
  currentUserId: string;
  isOwner: boolean;
}

export default function JourneyParticipantCostSummary({
  activities,
  activityCosts,
  participants,
  settlements,
  currency,
  journeyId,
  currentUserId,
  isOwner,
}: JourneyParticipantCostSummaryProps) {
  const participantTotals = calculateTotals(
    activities,
    activityCosts,
    participants,
    settlements,
  );

  if (participantTotals.length === 0) {
    return null;
  }

  const grandTotal = participantTotals.reduce(
    (sum, p) => sum + p.total + p.planned,
    0,
  );
  const withBalance = participantTotals.filter((p) => p.balance !== 0);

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
              {formatCurrency(
                participant.total + participant.planned,
                currency,
              )}
              {participant.planned > 0 && (
                <p className="text-right text-xs font-normal text-muted-foreground">
                  {formatCurrency(participant.planned, currency)} not paid yet
                </p>
              )}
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
      {withBalance.length > 0 && (
        <div className="rounded-lg bg-muted/40 p-3">
          <h4 className="text-sm font-semibold">Balances</h4>
          <p className="mt-1 text-xs text-muted-foreground">
            From activities marked as paid, after repayments.
          </p>
          <div className="mt-3 space-y-2">
            {withBalance.map((participant) => (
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
      <SettleUp
        journeyId={journeyId}
        currency={currency}
        currentUserId={currentUserId}
        isOwner={isOwner}
        participantIds={participants.map((p) => p.id)}
        names={Object.fromEntries(
          participantTotals.map((p) => [p.userId, p.name]),
        )}
        transfers={suggestTransfers(participantTotals)}
        settlements={settlements}
      />
    </div>
  );
}
