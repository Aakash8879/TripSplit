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

/** Solid sign colours; each one keeps a white icon readable. */
export const EXPENSE_CATEGORIES = [
  { value: "HOTEL", label: "Hotel", icon: Hotel, color: "#2457a6" },
  { value: "FOOD", label: "Food", icon: Utensils, color: "#b84a0b" },
  { value: "TRANSPORT", label: "Transport", icon: Car, color: "#3b4540" },
  { value: "FUEL", label: "Fuel", icon: Fuel, color: "#7d3f98" },
  { value: "SHOPPING", label: "Shopping", icon: ShoppingBag, color: "#b02a66" },
  { value: "ACTIVITIES", label: "Activities", icon: Ticket, color: "#08704d" },
  { value: "FLIGHTS", label: "Flights", icon: Plane, color: "#0b7391" },
  { value: "OTHER", label: "Other", icon: Receipt, color: "#66706a" },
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
