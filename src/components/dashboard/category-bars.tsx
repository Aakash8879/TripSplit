import { CategoryIcon } from "@/components/ui/category-icon";
import { getCategoryMeta } from "@/lib/categories";
import { formatMinorCurrency } from "@/lib/utils";

export function CategoryBars({
  data,
  currency,
}: {
  data: { category: string; amountMinor: number }[];
  currency: string;
}) {
  const max = Math.max(...data.map((d) => d.amountMinor), 1);
  return (
    <ul className="space-y-3.5">
      {data.map((d) => {
        const meta = getCategoryMeta(d.category);
        return (
          <li key={d.category} className="flex items-center gap-3">
            <CategoryIcon category={d.category} className="h-9 w-9" />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-3 text-sm">
                <span className="font-semibold">{meta.label}</span>
                <span className="font-bold tabular-nums">
                  {formatMinorCurrency(d.amountMinor, currency)}
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-muted">
                <div
                  className="h-full min-w-2 rounded-full"
                  style={{
                    width: `${(d.amountMinor / max) * 100}%`,
                    backgroundColor: meta.color,
                  }}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
