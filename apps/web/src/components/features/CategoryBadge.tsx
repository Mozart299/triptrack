import { getCategory } from '@/lib/categories';
import { Badge } from '@/components/ui/badge';

export default function CategoryBadge({
  category,
}: {
  category: string | null | undefined;
}) {
  const { label, icon: Icon } = getCategory(category);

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
