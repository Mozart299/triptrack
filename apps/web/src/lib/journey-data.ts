import type { SupabaseClient } from '@supabase/supabase-js';
import type { JourneyParticipantProfile, Profile } from '@/types';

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

  if (error) {
    console.error('Failed to load activity costs', error);
    return [];
  }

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

  if (error) {
    console.error('Failed to load journey participants', error);
    return [];
  }

  return ((data ?? []) as JourneyParticipantProfile[]).map((p) => ({
    id: p.user_id,
    email: p.email || '',
    full_name: p.full_name,
    avatar_url: p.avatar_url,
    created_at: '',
    updated_at: '',
  }));
}
