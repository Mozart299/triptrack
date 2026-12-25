import Link from 'next/link';
import { formatTripDates } from '@/components/features/TripCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { MyInvite } from '@/lib/journey-data';

/** Trips the signed-in user has been invited to but hasn't joined yet. */
export default function PendingInvites({ invites }: { invites: MyInvite[] }) {
  if (invites.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-muted-foreground">
        Trip invites
      </h2>
      {invites.map((invite) => (
        <Card key={invite.token}>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="truncate font-medium">{invite.title}</p>
              <p className="text-sm text-muted-foreground">
                {invite.destination} ·{' '}
                {formatTripDates(invite.start_date, invite.end_date)}
              </p>
              {invite.invited_by_name && (
                <p className="text-sm text-muted-foreground">
                  From {invite.invited_by_name}
                </p>
              )}
            </div>
            <Button asChild className="shrink-0">
              {/* Opening this page accepts the invite, so it must not prefetch. */}
              <Link
                href={`/invite/accept?token=${invite.token}`}
                prefetch={false}
              >
                Join trip
              </Link>
            </Button>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
