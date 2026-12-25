'use client';

import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import type { Activity, CostSplitType, Profile } from '@/types';
import ActivityForm, {
  ActivityFormData,
  ActivityCategory,
  ParticipantCost,
} from '@/components/features/ActivityForm';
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
import { Skeleton } from '@/components/ui/skeleton';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formerParticipant } from '@/lib/costs';
import { friendlyError } from '@/lib/errors';
import { saveActivity } from '@/lib/save-activity';

interface EditActivityViewProps {
  journeyId: string;
  activity: Activity;
  currency: string;
  tripStart: string;
  tripEnd: string;
  participants: Profile[];
  currentUserId: string;
  initialParticipantCosts: ParticipantCost[];
}

// Format a timestamp for a datetime-local input in the browser's timezone.
function toLocalInputValue(timestamp: string | null): string {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Nothing to subscribe to: only the server/browser snapshot difference matters.
const subscribeNoop = () => () => undefined;

export default function EditActivityView({
  journeyId,
  activity,
  currency,
  tripStart,
  tripEnd,
  participants,
  currentUserId,
  initialParticipantCosts,
}: EditActivityViewProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The scheduled time must be shown in the user's timezone, so the form
  // renders in the browser only (the data is already loaded, so this is instant).
  const isBrowser = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const activityId = activity.id;

  const initialData: ActivityFormData = {
    title: activity.title,
    description: activity.description || '',
    location: activity.location || '',
    scheduledAt: isBrowser ? toLocalInputValue(activity.scheduled_at) : '',
    category: (activity.category || 'other') as ActivityCategory,
    estimatedCost: activity.estimated_cost?.toString() || '',
    paidBy: activity.paid_by || activity.user_id,
    notes: activity.notes || '',
    costSplitType: (activity.cost_split_type || 'none') as CostSplitType,
  };
  const initialSelectedParticipants =
    activity.cost_split_type === 'equal'
      ? activity.split_participants || []
      : [];

  // Keep people removed from the trip visible while this activity's costs
  // involve them, so they can be reassigned.
  const participantIds = new Set(participants.map((p) => p.id));
  const formerIds = new Set(
    [
      initialData.paidBy,
      ...initialSelectedParticipants,
      ...initialParticipantCosts.map((c) => c.userId),
    ].filter((id) => !participantIds.has(id)),
  );
  const formParticipants = [
    ...participants,
    ...[...formerIds].map(formerParticipant),
  ];

  const handleSubmit = async (
    formData: ActivityFormData,
    participantCosts: ParticipantCost[],
    selectedParticipants: string[],
  ) => {
    setLoading(true);
    setError(null);

    const supabase = createClient();

    const { error: activityError } = await saveActivity(supabase, {
      journeyId,
      activityId,
      formData,
      participantCosts,
      selectedParticipants,
    });

    if (activityError) {
      setError(
        friendlyError(
          activityError,
          "We couldn't save your changes. Please try again.",
        ),
      );
      setLoading(false);
      return;
    }

    router.push(`/journeys/${journeyId}`);
    router.refresh();
  };

  const handleDelete = async () => {
    setDeleting(true);

    const supabase = createClient();
    const { error: deleteError } = await supabase
      .from('activities')
      .delete()
      .eq('id', activityId);

    if (deleteError) {
      toast.error(
        friendlyError(
          deleteError,
          "We couldn't delete this activity. Please try again.",
        ),
      );
      setDeleting(false);
      return;
    }

    toast.success('Activity deleted');
    router.push(`/journeys/${journeyId}`);
    router.refresh();
  };

  return (
    <div className="container-app py-6">
      <div className="mx-auto max-w-2xl">
        <Button asChild variant="ghost" className="mb-6 px-0">
          <Link href={`/journeys/${journeyId}`}>
            <ArrowLeft className="size-4" />
            Back to trip
          </Link>
        </Button>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Edit Activity</CardTitle>
            <CardDescription>
              Update the details, timing, and cost split for this activity.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!isBrowser ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : (
              <ActivityForm
                initialData={initialData}
                initialParticipantCosts={initialParticipantCosts}
                initialSelectedParticipants={initialSelectedParticipants}
                participants={formParticipants}
                currentUserId={currentUserId}
                currency={currency}
                tripStart={tripStart}
                tripEnd={tripEnd}
                loading={loading || deleting}
                error={error}
                cancelHref={`/journeys/${journeyId}`}
                submitLabel="Save Changes"
                onSubmit={handleSubmit}
                extraActions={
                  <div className="border-t pt-4">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          disabled={loading || deleting}
                          className="w-full min-h-[44px]"
                          variant="destructive"
                          size="lg"
                        >
                          {deleting ? 'Deleting...' : 'Delete Activity'}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            Delete this activity?
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            This removes the activity from the trip and cannot
                            be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel disabled={deleting}>
                            Cancel
                          </AlertDialogCancel>
                          <AlertDialogAction
                            onClick={handleDelete}
                            disabled={deleting}
                            variant="destructive"
                          >
                            Delete Activity
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                }
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
