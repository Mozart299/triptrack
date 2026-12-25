import type { SupabaseClient } from '@supabase/supabase-js';
import type { JourneyParticipantProfile, Profile, Settlement } from '@/types';

export interface ActivityCostEntry {
  activity_id: string;
  user_id: string;
  amount: number;
  notes: string | null;
  name: string;
}

interface CostRow {
  activity_id: string;
  user_id: string;
  amount: number;
  notes: string | null;
  profiles: { full_name: string | null; email: string | null } | null;
}

export async function loadActivityCosts(
  supabase: SupabaseClient,
  activityIds: string[],
): Promise<ActivityCostEntry[]> {
  if (activityIds.length === 0) return [];

  const { data, error } = await supabase
    .from('activity_participant_costs')
    .select(
      'activity_id, user_id, amount, notes, profiles:user_id (full_name, email)',
    )
    .in('activity_id', activityIds);

  // Missing costs would silently show wrong balances, so fail instead.
  if (error) throw error;

  return ((data ?? []) as unknown as CostRow[]).map((cost) => ({
    activity_id: cost.activity_id,
    user_id: cost.user_id,
    amount: Number(cost.amount),
    notes: cost.notes,
    name: cost.profiles?.full_name || cost.profiles?.email || 'Unknown',
  }));
}

export async function loadJourneyParticipants(
  supabase: SupabaseClient,
  journeyId: string,
): Promise<Profile[]> {
  const { data, error } = await supabase.rpc('get_journey_participants', {
    p_journey_id: journeyId,
  });

  if (error) throw error;

  return ((data ?? []) as JourneyParticipantProfile[]).map((p) => ({
    id: p.user_id,
    email: p.email || '',
    full_name: p.full_name,
    avatar_url: p.avatar_url,
    created_at: '',
    updated_at: '',
  }));
}

export async function loadSettlements(
  supabase: SupabaseClient,
  journeyId: string,
): Promise<Settlement[]> {
  const { data, error } = await supabase
    .from('settlements')
    .select('*')
    .eq('journey_id', journeyId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as Settlement[];
}

export interface MyInvite {
  token: string;
  title: string;
  destination: string;
  start_date: string;
  end_date: string;
  invited_by_name: string | null;
}

/** Trips the signed-in user has been invited to but hasn't joined. */
export async function loadMyInvites(
  supabase: SupabaseClient,
): Promise<MyInvite[]> {
  const { data, error } = await supabase.rpc('get_my_pending_invites');

  // The rest of the dashboard is still useful without these.
  if (error) {
    console.error('Failed to load invites', error);
    return [];
  }
  return (data ?? []) as MyInvite[];
}
