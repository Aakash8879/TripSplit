import {
  Hotel,
  Utensils,
  Car,
  Fuel,
  ShoppingBag,
  Ticket,
  Plane,
  Receipt,
  type LucideIcon,
} from "lucide-react";

export const EXPENSE_CATEGORIES = [
  { value: "HOTEL", label: "Hotel", icon: Hotel, color: "text-indigo-600 bg-indigo-50" },
  { value: "FOOD", label: "Food", icon: Utensils, color: "text-amber-600 bg-amber-50" },
  { value: "TRANSPORT", label: "Transport", icon: Car, color: "text-sky-600 bg-sky-50" },
  { value: "FUEL", label: "Fuel", icon: Fuel, color: "text-orange-600 bg-orange-50" },
  { value: "SHOPPING", label: "Shopping", icon: ShoppingBag, color: "text-pink-600 bg-pink-50" },
  { value: "ACTIVITIES", label: "Activities", icon: Ticket, color: "text-emerald-600 bg-emerald-50" },
  { value: "FLIGHTS", label: "Flights", icon: Plane, color: "text-violet-600 bg-violet-50" },
  { value: "OTHER", label: "Other", icon: Receipt, color: "text-slate-600 bg-slate-100" },
] as const;

export type ExpenseCategoryValue = (typeof EXPENSE_CATEGORIES)[number]["value"];

export function getCategoryMeta(category: string): {
  value: string;
  label: string;
  icon: LucideIcon;
  color: string;
} {
  return (
    EXPENSE_CATEGORIES.find((c) => c.value === category) ??
    EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]
  );
}
