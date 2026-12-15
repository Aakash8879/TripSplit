import { getCategoryMeta } from "@/lib/categories";
import { cn } from "@/lib/utils";

/** Category shown like a roadside facility sign: white symbol on a solid square. */
export function CategoryIcon({
  category,
  className,
}: {
  category: string;
  className?: string;
}) {
  const { icon: Icon, color } = getCategoryMeta(category);
  return (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white",
        className,
      )}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      <Icon className="h-5 w-5" />
    </span>
  );
}
