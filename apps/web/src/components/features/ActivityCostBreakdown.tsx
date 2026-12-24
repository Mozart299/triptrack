import { formatCurrency } from '@/lib/currency';
import type { ActivityCostEntry } from '@/lib/journey-data';

interface ActivityCostBreakdownProps {
  costs: ActivityCostEntry[];
  currency: string;
}

export default function ActivityCostBreakdown({
  costs,
  currency,
}: ActivityCostBreakdownProps) {
  if (costs.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">No individual costs set</p>
    );
  }

  const totalCost = costs.reduce((sum, cost) => sum + cost.amount, 0);

  return (
    <div className="mt-2 space-y-2">
      {costs.map((cost) => (
        <div
          key={cost.user_id}
          className="flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex-1 min-w-0">
            <span className="block truncate font-medium">{cost.name}</span>
            {cost.notes && (
              <span className="block truncate text-muted-foreground sm:ml-1 sm:inline">
                ({cost.notes})
              </span>
            )}
          </div>
          <span className="font-medium sm:shrink-0">
            {formatCurrency(cost.amount, currency)}
          </span>
        </div>
      ))}
      {costs.length > 1 && (
        <div className="flex flex-col gap-1 border-t pt-2 text-xs font-semibold sm:flex-row sm:items-center sm:justify-between">
          <span>Total</span>
          <span className="sm:shrink-0">
            {formatCurrency(totalCost, currency)}
          </span>
        </div>
      )}
    </div>
  );
}
