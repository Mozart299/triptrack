import Link from 'next/link';
import { ArrowRight, Wallet } from 'lucide-react';
import { calculateTotals } from '@/lib/costs';
import { formatCurrency } from '@/lib/currency';
import type { ActivityCostEntry } from '@/lib/journey-data';
import { cn } from '@/lib/utils';
import type { Activity, Profile } from '@/types';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface MoneySummaryProps {
  journeyId: string;
  currency: string;
  currentUserId: string;
  activities: Activity[];
  activityCosts: ActivityCostEntry[];
  participants: Profile[];
}

/** The current user's position on a trip: their share, what they paid, and the balance. */
export default function MoneySummary({
  journeyId,
  currency,
  currentUserId,
  activities,
  activityCosts,
  participants,
}: MoneySummaryProps) {
  const totals = calculateTotals(activities, activityCosts, participants);
  const me = totals.find((t) => t.userId === currentUserId);
  const tripTotal = totals.reduce((sum, t) => sum + t.total, 0);
  const balance = me?.balance ?? 0;
  const settled = Math.abs(balance) < 0.01;

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Wallet className="size-4 text-muted-foreground" />
          Money
        </CardTitle>
        <CardDescription>From split costs on this trip</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          className={cn(
            'rounded-lg p-4',
            settled
              ? 'bg-muted/50'
              : balance > 0
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-amber-50 text-amber-900',
          )}
        >
          <p className="text-sm">
            {settled
              ? "You're all settled"
              : balance > 0
                ? "You're owed"
                : 'You owe'}
          </p>
          {!settled && (
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {formatCurrency(Math.abs(balance), currency)}
            </p>
          )}
        </div>

        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Your share</dt>
            <dd className="font-medium tabular-nums">
              {formatCurrency(me?.total ?? 0, currency)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">You paid</dt>
            <dd className="font-medium tabular-nums">
              {formatCurrency(me?.paid ?? 0, currency)}
            </dd>
          </div>
          <div className="flex justify-between gap-4 border-t pt-2">
            <dt className="text-muted-foreground">Trip total</dt>
            <dd className="font-medium tabular-nums">
              {formatCurrency(tripTotal, currency)}
            </dd>
          </div>
        </dl>

        <Button asChild variant="ghost" size="sm" className="w-full">
          <Link href={`/journeys/${journeyId}#costs`}>
            See everyone&apos;s balances
            <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
