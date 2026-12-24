'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { friendlyError } from '@/lib/errors';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

const VARIANTS = {
  participant: {
    table: 'journey_participants',
    label: 'Remove',
    title: (name: string) => `Remove ${name} from this trip?`,
    description:
      "They'll lose access to the trip. Activities they added stay on the trip.",
    success: 'Removed from the trip',
    failure: "We couldn't remove them. Please try again.",
  },
  invite: {
    table: 'pending_invites',
    label: 'Cancel invite',
    title: (name: string) => `Cancel the invite to ${name}?`,
    description: 'The link in their invitation email will stop working.',
    success: 'Invite cancelled',
    failure: "We couldn't cancel the invite. Please try again.",
  },
} as const;

interface RemoveFromTripButtonProps {
  kind: keyof typeof VARIANTS;
  id: string;
  name: string;
}

export default function RemoveFromTripButton({
  kind,
  id,
  name,
}: RemoveFromTripButtonProps) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const variant = VARIANTS[kind];

  const handleRemove = async () => {
    setLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from(variant.table)
      .delete()
      .eq('id', id)
      .select('id');

    if (error || !data?.length) {
      toast.error(
        error ? friendlyError(error, variant.failure) : variant.failure,
      );
      setLoading(false);
      return;
    }

    toast.success(variant.success);
    router.refresh();
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          disabled={loading}
          aria-label={`${variant.label}: ${name}`}
          className="size-9 shrink-0 text-muted-foreground hover:text-destructive"
        >
          <X className="size-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{variant.title(name)}</AlertDialogTitle>
          <AlertDialogDescription>{variant.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Keep</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleRemove}
            disabled={loading}
            variant="destructive"
          >
            {variant.label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
