'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface MarkActivityPaidProps {
  activityId: string;
  initialPaidStatus: boolean;
  showLabel?: boolean;
}

export default function MarkActivityPaid({
  activityId,
  initialPaidStatus,
  showLabel = true,
}: MarkActivityPaidProps) {
  const [isPaid, setIsPaid] = useState(initialPaidStatus);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleToggle = async () => {
    setLoading(true);
    const supabase = createClient();

    const { error } = await supabase
      .from('activities')
      .update({ cost_paid: !isPaid })
      .eq('id', activityId);

    if (error) {
      toast.error('Failed to update');
    } else {
      setIsPaid(!isPaid);
      router.refresh();
    }
    setLoading(false);
  };

  return (
    <Button
      onClick={handleToggle}
      disabled={loading}
      variant="outline"
      aria-pressed={isPaid}
      title={isPaid ? 'Paid. Click to mark as unpaid' : 'Mark as paid'}
      className={cn(
        'min-h-[44px]',
        isPaid &&
          'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800',
      )}
    >
      {isPaid ? (
        <>
          <Check className="size-4" />
          {showLabel && <span>Paid</span>}
        </>
      ) : (
        <>
          <Wallet className="size-4" />
          {showLabel && <span>Mark as Paid</span>}
        </>
      )}
    </Button>
  );
}
