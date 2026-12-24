import {
  BedDouble,
  Bus,
  Camera,
  Music,
  Tag,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';

const CATEGORIES: Record<string, { label: string; icon: LucideIcon }> = {
  transport: { label: 'Transport', icon: Bus },
  accommodation: { label: 'Accommodation', icon: BedDouble },
  dining: { label: 'Dining', icon: UtensilsCrossed },
  sightseeing: { label: 'Sightseeing', icon: Camera },
  entertainment: { label: 'Entertainment', icon: Music },
  other: { label: 'Other', icon: Tag },
};

export default function CategoryBadge({
  category,
}: {
  category: string | null | undefined;
}) {
  const { label, icon: Icon } =
    CATEGORIES[category ?? 'other'] ?? CATEGORIES.other;

  return (
    <Badge
      variant="outline"
      className="gap-1 font-normal text-muted-foreground"
    >
      <Icon className="size-3" />
      {label}
    </Badge>
  );
}
