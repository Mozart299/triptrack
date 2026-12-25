import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Globe,
  MapPin,
  Pencil,
  Plus,
  Users,
} from 'lucide-react';
import InviteParticipant from '@/components/features/InviteParticipant';
import { createClient } from '@/lib/supabase/server';
import type { JourneyParticipant, Profile } from '@/types';

type ParticipantWithProfile = JourneyParticipant & {
  profiles: Profile | null;
};
import JourneyItinerary from '@/components/features/JourneyItinerary';
import DeleteJourneyButton from '@/components/features/DeleteJourneyButton';
import JourneyParticipantCostSummary from '@/components/features/JourneyParticipantCostSummary';
import RemoveFromTripButton from '@/components/features/RemoveFromTripButton';
import { loadActivityCosts, loadSettlements } from '@/lib/journey-data';
import { getActivityCost } from '@/lib/costs';
import { formatCurrency } from '@/lib/currency';
import { getJourneyTiming } from '@/lib/trip-dates';
import { timezoneLabel } from '@/lib/trip-time';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

export const dynamic = 'force-dynamic';

interface JourneyDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function JourneyDetailPage({
  params,
}: JourneyDetailPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: journey, error: journeyError } = await supabase
    .from('journeys')
    .select('*')
    .eq('id', id)
    .single();

  // No matching row, or an ID that isn't a UUID.
  if (journeyError && !['PGRST116', '22P02'].includes(journeyError.code)) {
    throw journeyError;
  }
  if (!journey) {
    notFound();
  }

  const [
    { data: activities, error: activitiesError },
    { data: participantsData, error: participantsError },
    { data: pendingInvites },
    settlements,
  ] = await Promise.all([
    supabase
      .from('activities')
      .select('*')
      .eq('journey_id', id)
      .order('scheduled_at', { ascending: true }),
    supabase
      .from('journey_participants')
      .select(
        `
        *,
        profiles:user_id (
          id,
          email,
          full_name,
          avatar_url,
          created_at,
          updated_at
        )
      `,
      )
      .eq('journey_id', id),
    supabase
      .from('pending_invites')
      .select('id, invitee_email, created_at')
      .eq('journey_id', id)
      .order('created_at', { ascending: false }),
    loadSettlements(supabase, id),
  ]);
  if (activitiesError) throw activitiesError;
  if (participantsError) throw participantsError;

  const participants = (participantsData ?? []) as ParticipantWithProfile[];
  const activityCosts = await loadActivityCosts(
    supabase,
    (activities ?? []).map((a) => a.id),
  );

  const isOwner = journey.user_id === user.id;
  const completedActivities =
    activities?.filter((a) => a.completed_at).length || 0;

  const today = new Date();
  const { startDate, endDate, isActive, isCompleted, daysUntil, tripDuration } =
    getJourneyTiming(journey, today);

  return (
    <div className="container-app py-8">
      <Button asChild variant="ghost" className="mb-6 px-0">
        <Link href="/journeys">
          <ArrowLeft className="size-4" />
          Back to trips
        </Link>
      </Button>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-3xl">{journey.title}</CardTitle>
          <CardDescription className="flex items-center gap-2 text-base">
            <MapPin className="size-4" />
            {journey.destination}
          </CardDescription>
          <CardAction>
            <Badge
              variant={isActive ? 'default' : 'secondary'}
              className={isCompleted ? 'bg-muted text-muted-foreground' : ''}
            >
              {isActive ? 'Active' : isCompleted ? 'Completed' : 'Planning'}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <CalendarDays className="size-4" />
              Start:{' '}
              {startDate.toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </div>
            <div className="flex items-center gap-1.5">
              <CalendarDays className="size-4" />
              End:{' '}
              {endDate.toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="size-4" />
              Duration: {tripDuration} day{tripDuration !== 1 ? 's' : ''}
            </div>
            {journey.timezone && (
              <div className="flex items-center gap-1.5">
                <Globe className="size-4" />
                Times in {timezoneLabel(journey.timezone)}
              </div>
            )}
          </div>

          {journey.description && (
            <p className="text-muted-foreground">{journey.description}</p>
          )}

          {isOwner && !journey.timezone && (
            <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
              This trip has no timezone, so activity times can look different to
              each traveler.{' '}
              <Link
                href={`/journeys/${id}/edit`}
                className="font-medium underline underline-offset-4"
              >
                Set the destination&apos;s timezone
              </Link>
            </p>
          )}

          {!isCompleted && !isActive && daysUntil > 0 && (
            <div className="flex items-center gap-2 rounded-lg bg-secondary px-4 py-3 text-sm text-secondary-foreground">
              <Clock className="size-4" />
              Your trip starts in {daysUntil} day{daysUntil !== 1 ? 's' : ''}
            </div>
          )}

          {isActive && (
            <div className="rounded-lg bg-accent px-4 py-3 text-sm text-accent-foreground">
              Your trip is happening now.
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <Card>
          <CardContent className="px-3 pt-3 pb-4">
            <div className="text-xs text-muted-foreground">Activities</div>
            <div className="mt-1 text-xl font-semibold">
              {completedActivities}/{activities?.length || 0}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">done</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="px-3 pt-3 pb-4">
            <div className="text-xs text-muted-foreground">Participants</div>
            <div className="mt-1 text-xl font-semibold">
              {participants?.length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="px-3 pt-3 pb-4">
            <div className="text-xs text-muted-foreground">Budget</div>
            <div className="mt-1 text-lg font-semibold leading-tight">
              {formatCurrency(
                (activities ?? []).reduce(
                  (sum, a) =>
                    sum +
                    getActivityCost(
                      a,
                      activityCosts.filter((c) => c.activity_id === a.id),
                    ),
                  0,
                ),
                journey.currency,
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Itinerary</CardTitle>
              <CardAction>
                <Button asChild>
                  <Link href={`/journeys/${id}/activities/new`}>
                    <Plus className="size-4" />
                    Add Activity
                  </Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              <JourneyItinerary
                journeyId={id}
                startDate={journey.start_date}
                endDate={journey.end_date}
                currency={journey.currency}
                timezone={journey.timezone}
                activities={activities ?? []}
                activityCosts={activityCosts}
                manageableIds={(activities ?? [])
                  .filter((a) => isOwner || a.user_id === user.id)
                  .map((a) => a.id)}
              />
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Participants</CardTitle>
            </CardHeader>
            <CardContent>
              {participants && participants.length > 0 ? (
                <>
                  <div className="space-y-3 mb-6">
                    {participants.map((participant) => {
                      const profile = participant.profiles;

                      return (
                        <div
                          key={participant.id}
                          className="flex items-center gap-3"
                        >
                          <Avatar className="size-10">
                            {profile?.avatar_url && (
                              <AvatarImage
                                src={profile.avatar_url}
                                alt={profile.full_name || profile.email}
                              />
                            )}
                            <AvatarFallback className="font-semibold">
                              {profile?.full_name?.[0]?.toUpperCase() ||
                                profile?.email?.[0]?.toUpperCase() ||
                                '?'}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium truncate">
                              {profile?.full_name || 'Unknown'}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">
                              {profile?.email}
                            </div>
                          </div>
                          {participant.role === 'owner' ? (
                            <Badge variant="secondary">Owner</Badge>
                          ) : (
                            isOwner && (
                              <RemoveFromTripButton
                                kind="participant"
                                id={participant.id}
                                name={
                                  profile?.full_name ||
                                  profile?.email ||
                                  'this person'
                                }
                              />
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <Separator className="mb-4" />
                  {isOwner && pendingInvites && pendingInvites.length > 0 && (
                    <>
                      <div className="mb-4 space-y-2">
                        <h3 className="text-sm font-semibold">
                          Pending Invites
                        </h3>
                        {pendingInvites.map((invite) => (
                          <div
                            key={invite.id}
                            className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 px-3 py-2"
                          >
                            <span className="min-w-0 truncate text-sm">
                              {invite.invitee_email}
                            </span>
                            <div className="flex shrink-0 items-center gap-1">
                              <Badge variant="outline">Pending</Badge>
                              <RemoveFromTripButton
                                kind="invite"
                                id={invite.id}
                                name={invite.invitee_email}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                      <Separator className="mb-4" />
                    </>
                  )}
                  <div id="costs" className="scroll-mt-20">
                    <JourneyParticipantCostSummary
                      activities={activities ?? []}
                      activityCosts={activityCosts}
                      participants={participants
                        .map((p) => p.profiles)
                        .filter((p): p is Profile => p !== null)}
                      settlements={settlements}
                      currency={journey.currency}
                      journeyId={id}
                      currentUserId={user.id}
                      isOwner={isOwner}
                    />
                  </div>
                </>
              ) : (
                <div className="text-center py-4">
                  <Users className="mx-auto mb-3 size-8 text-muted-foreground" />
                  <p className="text-muted-foreground text-sm">
                    Just you on this journey
                  </p>
                </div>
              )}

              {isOwner && <InviteParticipant journeyId={id} />}
            </CardContent>
          </Card>

          {isOwner && (
            <Card className="mt-6">
              <CardHeader>
                <CardTitle className="text-xl">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button asChild variant="secondary" className="w-full">
                  <Link href={`/journeys/${id}/edit`}>
                    <Pencil className="size-4" />
                    Edit trip
                  </Link>
                </Button>
                <DeleteJourneyButton journeyId={id} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
