import {
  BedDouble,
  Bus,
  Camera,
  Music,
  Tag,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';

export const CATEGORIES: Record<string, { label: string; icon: LucideIcon }> = {
  transport: { label: 'Transport', icon: Bus },
  accommodation: { label: 'Accommodation', icon: BedDouble },
  dining: { label: 'Dining', icon: UtensilsCrossed },
  sightseeing: { label: 'Sightseeing', icon: Camera },
  entertainment: { label: 'Entertainment', icon: Music },
  other: { label: 'Other', icon: Tag },
};

export function getCategory(category: string | null | undefined) {
  return CATEGORIES[category ?? 'other'] ?? CATEGORIES.other;
}
