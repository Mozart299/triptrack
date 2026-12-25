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
import { saveActivity } from '@/lib/save-activity';

interface NewActivityViewProps {
  journeyId: string;
  currency: string;
  timezone: string | null;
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
  timezone,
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

    const { error: activityError } = await saveActivity(supabase, {
      journeyId,
      timezone,
      formData,
      participantCosts,
      selectedParticipants,
    });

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
              timezone={timezone}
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
