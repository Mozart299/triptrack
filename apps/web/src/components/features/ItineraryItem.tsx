'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Check, ChevronDown, MapPin, Wallet } from 'lucide-react';
import ActivityActions from '@/components/features/ActivityActions';
import ActivityCostBreakdown from '@/components/features/ActivityCostBreakdown';
import CategoryBadge from '@/components/features/CategoryBadge';
import CheckInButton from '@/components/features/CheckInButton';
import MarkActivityPaid from '@/components/features/MarkActivityPaid';
import UndoCheckIn from '@/components/features/UndoCheckIn';
import { getCategory } from '@/lib/categories';
import { getActivityCost } from '@/lib/costs';
import { formatCurrency } from '@/lib/currency';
import type { ActivityCostEntry } from '@/lib/journey-data';
import { toTripTime } from '@/lib/trip-time';
import { cn } from '@/lib/utils';
import type { Activity } from '@/types';

interface ItineraryItemProps {
  activity: Activity;
  journeyId: string;
  currency: string;
  timezone: string | null;
  costs: ActivityCostEntry[];
  canManage: boolean;
  now: Date;
}

export default function ItineraryItem({
  activity,
  journeyId,
  currency,
  timezone,
  costs,
  canManage,
  now,
}: ItineraryItemProps) {
  const [open, setOpen] = useState(false);
  const { icon: CategoryIcon } = getCategory(activity.category);
  const scheduledAt = activity.scheduled_at
    ? toTripTime(activity.scheduled_at, timezone)
    : null;
  const done = Boolean(activity.completed_at);
  const cost = getActivityCost(activity, costs);
  const hasCost = cost > 0;
  const canCheckIn = !done && (!scheduledAt || scheduledAt <= now);
  const detailsId = `activity-${activity.id}-details`;

  return (
    <li className={cn('rounded-lg border bg-card', open && 'shadow-sm')}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={detailsId}
        className="flex w-full items-center gap-3 rounded-lg p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="w-16 shrink-0 text-sm font-medium tabular-nums text-muted-foreground">
          {scheduledAt ? format(scheduledAt, 'h:mm a') : 'Any time'}
        </span>
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-full',
            done
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-accent text-accent-foreground',
          )}
        >
          {done ? (
            <Check className="size-4" />
          ) : (
            <CategoryIcon className="size-4" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'block truncate font-medium',
              done && 'text-muted-foreground line-through',
            )}
          >
            {activity.title}
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {activity.location && (
              <span className="flex max-w-full min-w-[min(6rem,max-content)] items-center gap-1">
                <MapPin className="size-3 shrink-0" />
                <span className="truncate">{activity.location}</span>
              </span>
            )}
            {hasCost && (
              <span
                className={cn(
                  'flex shrink-0 items-center gap-1',
                  activity.cost_paid && 'text-emerald-700',
                )}
              >
                <Wallet className="size-3" />
                {formatCurrency(cost, currency)}
                {activity.cost_paid && ' · Paid'}
              </span>
            )}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>

      {open && (
        <div id={detailsId} className="space-y-3 border-t px-3 pt-3 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={activity.category} />
            {scheduledAt && (
              <span className="text-xs text-muted-foreground">
                {format(scheduledAt, 'EEE, d MMM · h:mm a')}
              </span>
            )}
          </div>

          {activity.description && (
            <p className="text-sm text-muted-foreground">
              {activity.description}
            </p>
          )}

          {hasCost && activity.cost_split_type === 'equal' && (
            <p className="text-xs text-muted-foreground">
              Split equally between {activity.split_participants?.length ?? 0}{' '}
              people
            </p>
          )}
          {hasCost && activity.cost_split_type === 'individual' && (
            <div className="rounded-lg border bg-muted/40 p-2">
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                Individual costs
              </p>
              <ActivityCostBreakdown costs={costs} currency={currency} />
            </div>
          )}

          {activity.notes && (
            <p className="rounded-lg bg-muted/40 p-2 text-xs text-muted-foreground">
              {activity.notes}
            </p>
          )}

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              {hasCost && (
                <MarkActivityPaid
                  activityId={activity.id}
                  initialPaidStatus={activity.cost_paid}
                />
              )}
              {canCheckIn && <CheckInButton activityId={activity.id} />}
              {done && <UndoCheckIn activityId={activity.id} />}
              <ActivityActions activityId={activity.id} journeyId={journeyId} />
            </div>
          )}
        </div>
      )}
    </li>
  );
}
