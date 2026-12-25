export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      journeys: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          user_id: string
          title: string
          description: string | null
          destination: string
          start_date: string
          end_date: string
          status: 'planning' | 'active' | 'completed'
          cover_image_url: string | null
          currency: string
          timezone: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          user_id: string
          title: string
          description?: string | null
          destination: string
          start_date: string
          end_date: string
          status?: 'planning' | 'active' | 'completed'
          cover_image_url?: string | null
          currency?: string
          timezone?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          user_id?: string
          title?: string
          description?: string | null
          destination?: string
          start_date?: string
          end_date?: string
          status?: 'planning' | 'active' | 'completed'
          cover_image_url?: string | null
          currency?: string
          timezone?: string | null
        }
      }
      settlements: {
        Row: {
          id: string
          created_at: string
          journey_id: string
          from_user: string
          to_user: string
          amount: number
          created_by: string
        }
        Insert: {
          id?: string
          created_at?: string
          journey_id: string
          from_user: string
          to_user: string
          amount: number
          created_by: string
        }
        Update: {
          id?: string
          created_at?: string
          journey_id?: string
          from_user?: string
          to_user?: string
          amount?: number
          created_by?: string
        }
      }
      activities: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          journey_id: string
          user_id: string
          paid_by: string | null
          title: string
          description: string | null
          location: string | null
          scheduled_at: string | null
          completed_at: string | null
          category: 'transport' | 'accommodation' | 'dining' | 'sightseeing' | 'entertainment' | 'other'
          notes: string | null
          estimated_cost: number | null
          cost_split_type: 'equal' | 'individual' | 'none'
          cost_paid: boolean
          split_participants: string[]
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          journey_id: string
          user_id: string
          paid_by?: string | null
          title: string
          description?: string | null
          location?: string | null
          scheduled_at?: string | null
          completed_at?: string | null
          category?: 'transport' | 'accommodation' | 'dining' | 'sightseeing' | 'entertainment' | 'other'
          notes?: string | null
          estimated_cost?: number | null
          cost_split_type?: 'equal' | 'individual' | 'none'
          cost_paid?: boolean
          split_participants?: string[]
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          journey_id?: string
          user_id?: string
          paid_by?: string | null
          title?: string
          description?: string | null
          location?: string | null
          scheduled_at?: string | null
          completed_at?: string | null
          category?: 'transport' | 'accommodation' | 'dining' | 'sightseeing' | 'entertainment' | 'other'
          notes?: string | null
          estimated_cost?: number | null
          cost_split_type?: 'equal' | 'individual' | 'none'
          cost_paid?: boolean
          split_participants?: string[]
        }
      }
      expenses: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          journey_id: string
          user_id: string
          activity_id: string | null
          title: string
          amount: number
          currency: string
          category: 'transport' | 'accommodation' | 'food' | 'activities' | 'shopping' | 'other'
          paid_by: string
          split_with: string[]
          notes: string | null
          receipt_url: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          journey_id: string
          user_id: string
          activity_id?: string | null
          title: string
          amount: number
          currency?: string
          category?: 'transport' | 'accommodation' | 'food' | 'activities' | 'shopping' | 'other'
          paid_by: string
          split_with?: string[]
          notes?: string | null
          receipt_url?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          journey_id?: string
          user_id?: string
          activity_id?: string | null
          title?: string
          amount?: number
          currency?: string
          category?: 'transport' | 'accommodation' | 'food' | 'activities' | 'shopping' | 'other'
          paid_by?: string
          split_with?: string[]
          notes?: string | null
          receipt_url?: string | null
        }
      }
      journey_participants: {
        Row: {
          id: string
          created_at: string
          journey_id: string
          user_id: string
          role: 'owner' | 'participant'
          joined_at: string
        }
        Insert: {
          id?: string
          created_at?: string
          journey_id: string
          user_id: string
          role?: 'owner' | 'participant'
          joined_at?: string
        }
        Update: {
          id?: string
          created_at?: string
          journey_id?: string
          user_id?: string
          role?: 'owner' | 'participant'
          joined_at?: string
        }
      }
      profiles: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          email: string
          full_name: string | null
          avatar_url: string | null
        }
        Insert: {
          id: string
          created_at?: string
          updated_at?: string
          email: string
          full_name?: string | null
          avatar_url?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          email?: string
          full_name?: string | null
          avatar_url?: string | null
        }
      }
      activity_participant_costs: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          activity_id: string
          user_id: string
          amount: number
          notes: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          activity_id: string
          user_id: string
          amount: number
          notes?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          activity_id?: string
          user_id?: string
          amount?: number
          notes?: string | null
        }
      }
      pending_invites: {
        Row: {
          id: string
          created_at: string
          token: string
          journey_id: string
          invitee_email: string
        }
        Insert: {
          id?: string
          created_at?: string
          token: string
          journey_id: string
          invitee_email: string
        }
        Update: {
          id?: string
          created_at?: string
          token?: string
          journey_id?: string
          invitee_email?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}
