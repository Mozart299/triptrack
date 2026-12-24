'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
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

interface DeleteActivityButtonProps {
  activityId: string;
  /** When given, the dialog is controlled from outside and no trigger button is rendered. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function DeleteActivityButton({
  activityId,
  open,
  onOpenChange,
}: DeleteActivityButtonProps) {
  const controlled = open !== undefined;
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    setLoading(true);
    const supabase = createClient();

    const { error } = await supabase
      .from('activities')
      .delete()
      .eq('id', activityId);

    if (error) {
      toast.error(
        friendlyError(
          error,
          "We couldn't delete this activity. Please try again.",
        ),
      );
      setLoading(false);
      return;
    }

    router.refresh();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {!controlled && (
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            disabled={loading}
            className="text-destructive hover:bg-destructive/10 hover:text-destructive min-h-[44px]"
          >
            <Trash2 className="size-4" />
            Delete
          </Button>
        </AlertDialogTrigger>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete activity?</AlertDialogTitle>
          <AlertDialogDescription>
            This cannot be undone. All cost data for this activity will also be
            deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={loading}
            variant="destructive"
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
