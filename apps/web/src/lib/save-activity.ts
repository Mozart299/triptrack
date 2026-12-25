import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ActivityFormData,
  ParticipantCost,
} from '@/components/features/ActivityForm';

interface SaveActivityInput {
  journeyId: string;
  /** Omit to create a new activity. */
  activityId?: string;
  formData: ActivityFormData;
  participantCosts: ParticipantCost[];
  selectedParticipants: string[];
}

/** Saves an activity and its cost split together: either both are stored or neither. */
export async function saveActivity(
  supabase: SupabaseClient,
  {
    journeyId,
    activityId,
    formData,
    participantCosts,
    selectedParticipants,
  }: SaveActivityInput,
) {
  const { error } = await supabase.rpc('save_activity', {
    p_journey_id: journeyId,
    p_activity_id: activityId ?? null,
    p_activity: {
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
      paid_by: formData.paidBy || null,
      notes: formData.notes || null,
      cost_split_type: formData.costSplitType,
      split_participants:
        formData.costSplitType === 'equal' ? selectedParticipants : [],
    },
    p_costs:
      formData.costSplitType === 'individual'
        ? participantCosts
            .filter((c) => c.amount > 0)
            .map((c) => ({
              user_id: c.userId,
              amount: c.amount,
              notes: c.notes || null,
            }))
        : [],
  });
  return { error };
}
