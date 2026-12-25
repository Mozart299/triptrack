'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { Transfer } from '@/lib/costs';
import { formatCurrency } from '@/lib/currency';
import { friendlyError } from '@/lib/errors';
import { createClient } from '@/lib/supabase/client';
import type { Settlement } from '@/types';

interface SettleUpProps {
  journeyId: string;
  currency: string;
  currentUserId: string;
  isOwner: boolean;
  /** People still on the trip. Only the owner can settle with someone who left. */
  participantIds: string[];
  names: Record<string, string>;
  transfers: Transfer[];
  settlements: Settlement[];
}

/** Who should pay whom, and the repayments already made. */
export default function SettleUp({
  journeyId,
  currency,
  currentUserId,
  isOwner,
  participantIds,
  names,
  transfers,
  settlements,
}: SettleUpProps) {
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const canRecord = ({ from, to }: Transfer) =>
    isOwner ||
    ((from === currentUserId || to === currentUserId) &&
      participantIds.includes(from) &&
      participantIds.includes(to));

  const record = async ({ from, to, amount }: Transfer) => {
    setSaving(true);
    const { error } = await createClient().from('settlements').insert({
      journey_id: journeyId,
      from_user: from,
      to_user: to,
      amount,
      created_by: currentUserId,
    });
    if (error) {
      toast.error(
        friendlyError(
          error,
          "We couldn't record this repayment. Please try again.",
        ),
      );
    } else {
      toast.success('Repayment recorded');
      router.refresh();
    }
    setSaving(false);
  };

  const undo = async (id: string) => {
    setSaving(true);
    const { data, error } = await createClient()
      .from('settlements')
      .delete()
      .eq('id', id)
      .select('id');
    const failure = "We couldn't undo this repayment. Please try again.";
    if (error || !data?.length) {
      toast.error(error ? friendlyError(error, failure) : failure);
    } else {
      toast.success('Repayment removed');
      router.refresh();
    }
    setSaving(false);
  };

  const renderPeople = (from: string, to: string) => (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="truncate">{names[from] ?? 'Former traveler'}</span>
      <ArrowRight
        aria-label="pays"
        className="size-3.5 shrink-0 text-muted-foreground"
      />
      <span className="truncate">{names[to] ?? 'Former traveler'}</span>
    </span>
  );

  if (transfers.length === 0 && settlements.length === 0) return null;

  return (
    <div className="space-y-4 rounded-lg bg-muted/40 p-3 text-sm">
      {transfers.length > 0 && (
        <div>
          <h4 className="font-semibold">Settle up</h4>
          <ul className="mt-2 space-y-3">
            {transfers.map((transfer) => (
              <li key={`${transfer.from}-${transfer.to}`} className="space-y-1">
                <div className="flex items-center justify-between gap-3">
                  {renderPeople(transfer.from, transfer.to)}
                  <span className="shrink-0 font-semibold tabular-nums">
                    {formatCurrency(transfer.amount, currency)}
                  </span>
                </div>
                {canRecord(transfer) && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={saving}
                    onClick={() => record(transfer)}
                  >
                    Mark as repaid
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {settlements.length > 0 && (
        <div>
          <h4 className="font-semibold">Repayments</h4>
          <ul className="mt-2 space-y-2">
            {settlements.map((settlement) => (
              <li
                key={settlement.id}
                className="flex items-center justify-between gap-3"
              >
                {renderPeople(settlement.from_user, settlement.to_user)}
                <span className="flex shrink-0 items-center gap-1 tabular-nums">
                  {formatCurrency(settlement.amount, currency)}
                  {(isOwner || settlement.created_by === currentUserId) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={saving}
                      onClick={() => undo(settlement.id)}
                    >
                      Undo
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
