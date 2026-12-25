import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { existingUserEmail, newUserEmail, type EmailContent } from './templates.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

interface InviteRequest {
  journeyId: string;
  inviteeEmail: string;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Get environment variables
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendApiKey = Deno.env.get('RESEND_API_KEY')!;
    const appUrl = Deno.env.get('APP_URL') || 'http://localhost:3000';

    console.log('Environment check:', {
      hasSupabaseUrl: !!supabaseUrl,
      hasServiceKey: !!supabaseServiceKey,
      hasResendKey: !!resendApiKey,
      appUrl
    });

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase environment variables');
    }

    if (!resendApiKey) {
      throw new Error('Missing RESEND_API_KEY environment variable. Please set it in Supabase Dashboard → Settings → Edge Functions');
    }

    // Parse request body
    const { journeyId, inviteeEmail: rawInviteeEmail }: InviteRequest = await req.json();
    const inviteeEmail = rawInviteeEmail?.trim().toLowerCase();

    if (!journeyId || !inviteeEmail) {
      return new Response(
        JSON.stringify({ error: 'Please enter an email address.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase admin client
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // The service-role client bypasses RLS, so verify the caller here.
    const accessToken = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
    const { data: callerData } = accessToken
      ? await supabase.auth.getUser(accessToken)
      : { data: { user: null } };
    const caller = callerData.user;

    if (!caller) {
      return new Response(
        JSON.stringify({ error: 'Your session has expired. Please sign in again.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get journey details
    const { data: journey, error: journeyError } = await supabase
      .from('journeys')
      .select('id, title, destination, start_date, end_date, user_id')
      .eq('id', journeyId)
      .single();

    if (journeyError || !journey) {
      return new Response(
        JSON.stringify({ error: "We couldn't find this trip." }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Only the journey owner may add participants, matching the RLS policy on journey_participants.
    if (journey.user_id !== caller.id) {
      return new Response(
        JSON.stringify({ error: 'Only the trip owner can invite people.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Look the name up here rather than trusting one sent by the client.
    const { data: inviterProfile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', caller.id)
      .single();
    const inviterName = inviterProfile?.full_name?.trim() || 'A friend';

    const trip = {
      title: journey.title,
      destination: journey.destination,
      dates: `${formatDate(journey.start_date)} - ${formatDate(journey.end_date)}`,
    };

    // Check if user exists with this email
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id, email, full_name')
      .eq('email', inviteeEmail)
      .single();

    let email: EmailContent;

    if (existingProfile) {
      // User exists - send journey invitation
      // Check if already a participant
      const { data: existingParticipant } = await supabase
        .from('journey_participants')
        .select('id')
        .eq('journey_id', journeyId)
        .eq('user_id', existingProfile.id)
        .single();

      if (existingParticipant) {
        return new Response(
          JSON.stringify({ error: "They're already on this trip." }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Add user as participant
      const { error: participantError } = await supabase
        .from('journey_participants')
        .insert({
          journey_id: journeyId,
          user_id: existingProfile.id,
          role: 'participant',
        });

      if (participantError) {
        throw participantError;
      }

      // They may have been invited before they had an account.
      await supabase
        .from('pending_invites')
        .delete()
        .eq('journey_id', journeyId)
        .eq('invitee_email', inviteeEmail);

      email = existingUserEmail({
        inviterName,
        inviteeName: existingProfile.full_name,
        trip,
        tripUrl: `${appUrl}/journeys/${journeyId}`,
      });
    } else {
      // User doesn't exist - record a pending invite they can accept after signing up
      const { data: pendingInvite, error: pendingError } = await supabase
        .from('pending_invites')
        .upsert(
          { journey_id: journeyId, invitee_email: inviteeEmail, invited_by: caller.id },
          { onConflict: 'journey_id,invitee_email' },
        )
        .select('token')
        .single();

      if (pendingError || !pendingInvite) {
        throw pendingError ?? new Error('Failed to create invitation');
      }

      const acceptPath = encodeURIComponent(`/invite/accept?token=${pendingInvite.token}`);
      const signupUrl = `${appUrl}/signup?email=${encodeURIComponent(inviteeEmail)}&redirect=${acceptPath}`;
      const loginUrl = `${appUrl}/login?redirect=${acceptPath}`;

      email = newUserEmail({ inviterName, trip, signupUrl, loginUrl });
    }

    // Send email via Resend
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: Deno.env.get('INVITE_FROM_EMAIL') || 'TripTrack <invites@triptrack.xyz>',
        to: [inviteeEmail],
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
    });

    if (!resendResponse.ok) {
      console.error('Resend API error:', resendResponse.status, await resendResponse.text());

      // An existing user has already been added to the trip; that part succeeded.
      if (existingProfile) {
        return new Response(
          JSON.stringify({ success: true, userExists: true, participantAdded: true, emailSent: false }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          error: "We couldn't send the invitation email. Please check the address and try again.",
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const resendData = await resendResponse.json();

    return new Response(
      JSON.stringify({
        success: true,
        userExists: !!existingProfile,
        participantAdded: !!existingProfile,
        emailSent: true,
        emailId: resendData.id,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in send-journey-invite:', error);
    return new Response(
      JSON.stringify({
        error: "We couldn't send the invitation right now. Please try again in a few minutes.",
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
