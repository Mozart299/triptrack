'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Profile } from '@/types';
import ActivityForm, {
  ActivityFormData,
  ParticipantCost,
  defaultActivityFormData,
} from '@/components/features/ActivityForm';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { friendlyError } from '@/lib/errors';

interface NewActivityViewProps {
  journeyId: string;
  currency: string;
  tripStart: string;
  tripEnd: string;
  /** Pre-selected day (`yyyy-MM-dd`), e.g. from an itinerary day's Add link. */
  initialDate?: string;
  participants: Profile[];
  currentUserId: string;
}

export default function NewActivityView({
  journeyId,
  currency,
  tripStart,
  tripEnd,
  initialDate,
  participants,
  currentUserId,
}: NewActivityViewProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (
    formData: ActivityFormData,
    participantCosts: ParticipantCost[],
    selectedParticipants: string[],
  ) => {
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError('You must be logged in to create an activity');
      setLoading(false);
      return;
    }

    const { data: activity, error: activityError } = await supabase
      .from('activities')
      .insert({
        journey_id: journeyId,
        user_id: user.id,
        paid_by: formData.paidBy || user.id,
        title: formData.title,
        description: formData.description || null,
        location: formData.location || null,
        scheduled_at: formData.scheduledAt
          ? new Date(formData.scheduledAt).toISOString()
          : null,
        category: formData.category,
        estimated_cost: formData.estimatedCost
          ? parseFloat(formData.estimatedCost)
          : null,
        notes: formData.notes || null,
        cost_split_type: formData.costSplitType,
        split_participants:
          formData.costSplitType === 'equal' ? selectedParticipants : [],
      })
      .select()
      .single();

    if (activityError) {
      setError(
        friendlyError(
          activityError,
          "We couldn't add this activity. Please try again.",
        ),
      );
      setLoading(false);
      return;
    }

    if (
      formData.costSplitType === 'individual' &&
      activity &&
      participantCosts.length > 0
    ) {
      const costsToInsert = participantCosts
        .filter((c) => c.amount > 0)
        .map((c) => ({
          activity_id: activity.id,
          user_id: c.userId,
          amount: c.amount,
          notes: c.notes || null,
        }));

      if (costsToInsert.length > 0) {
        const { error: costsError } = await supabase
          .from('activity_participant_costs')
          .insert(costsToInsert);

        if (costsError) {
          setError(
            friendlyError(
              costsError,
              "The activity was added, but its cost split couldn't be saved. Open the activity and try again.",
            ),
          );
          setLoading(false);
          return;
        }
      }
    }

    router.push(`/journeys/${journeyId}`);
    router.refresh();
  };

  return (
    <div className="container-app py-6">
      <div className="mx-auto max-w-2xl">
        <Button asChild variant="ghost" className="mb-6 px-0">
          <Link href={`/journeys/${journeyId}`}>
            <ArrowLeft className="size-4" />
            Back to Journey
          </Link>
        </Button>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Add New Activity</CardTitle>
            <CardDescription>
              Add a plan, booking, meal, or stop to this trip.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ActivityForm
              initialData={{
                ...defaultActivityFormData,
                scheduledAt: initialDate ? `${initialDate}T09:00` : '',
              }}
              participants={participants}
              currentUserId={currentUserId}
              currency={currency}
              tripStart={tripStart}
              tripEnd={tripEnd}
              loading={loading}
              error={error}
              cancelHref={`/journeys/${journeyId}`}
              submitLabel="Add Activity"
              onSubmit={handleSubmit}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
