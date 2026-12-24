import { redirect } from 'next/navigation';
import Link from 'next/link';
import { XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

function InvalidInvitePage({ message }: { message: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="justify-items-center">
          <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <XCircle className="size-6" />
          </div>
          <CardTitle>Invalid Invitation</CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="w-full">
            <Link href="/dashboard">Go to Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default async function InviteAcceptPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return <InvalidInvitePage message="No invitation token was provided." />;
  }

  const admin = createAdminClient();
  const { data: invites } = await admin
    .from('pending_invites')
    .select('*')
    .eq('token', token)
    .limit(1);

  const invite = invites?.[0];
  if (!invite) {
    return (
      <InvalidInvitePage message="This invitation has expired or already been used." />
    );
  }

  const supabase = await createClient();
  const {
    data: { user: currentUser },
  } = await supabase.auth.getUser();

  if (!currentUser) {
    redirect(
      `/login?redirect=${encodeURIComponent(`/invite/accept?token=${token}`)}`,
    );
  }

  if (currentUser.email?.toLowerCase() !== invite.invitee_email.toLowerCase()) {
    return (
      <InvalidInvitePage
        message={`This invitation was sent to ${invite.invitee_email}. Sign in with that email to accept it.`}
      />
    );
  }

  const { error: joinError } = await admin.from('journey_participants').upsert(
    {
      journey_id: invite.journey_id,
      user_id: currentUser.id,
      role: 'participant',
    },
    { onConflict: 'journey_id,user_id', ignoreDuplicates: true },
  );

  if (joinError) {
    return (
      <InvalidInvitePage message="We couldn't add you to this trip. Please try the link again." />
    );
  }

  await admin.from('pending_invites').delete().eq('id', invite.id);

  redirect(`/journeys/${invite.journey_id}`);
}
