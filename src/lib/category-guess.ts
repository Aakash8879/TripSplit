import type { ExpenseCategoryValue } from "@/lib/categories";

/**
 * Words people actually type for trip bills, including common Hindi/Hinglish
 * ones. Checked in order, so more specific categories come first
 * ("flight" before "ticket", "petrol pump" before "pump").
 */
const RULES: { category: ExpenseCategoryValue; words: string[] }[] = [
  {
    category: "FLIGHTS",
    words: ["flight", "flights", "airfare", "indigo", "air india", "akasa", "spicejet", "vistara", "boarding pass"],
  },
  {
    category: "FUEL",
    words: ["petrol", "diesel", "fuel", "cng", "gas station", "petrol pump", "ev charging", "charging"],
  },
  {
    category: "HOTEL",
    words: ["hotel", "hostel", "villa", "resort", "airbnb", "homestay", "room", "rooms", "stay", "lodge", "guest house", "guesthouse", "camp", "tent", "oyo", "booking.com", "check-in", "checkin"],
  },
  {
    category: "TRANSPORT",
    words: ["cab", "taxi", "uber", "ola", "rapido", "auto", "rickshaw", "bus", "train", "irctc", "metro", "toll", "parking", "scooter", "bike rental", "car rental", "rental", "ferry", "boat", "tempo traveller", "fastag", "driver"],
  },
  {
    category: "FOOD",
    words: ["food", "dinner", "lunch", "breakfast", "brunch", "snacks", "snack", "restaurant", "cafe", "café", "coffee", "chai", "tea", "thali", "dhaba", "pizza", "burger", "biryani", "zomato", "swiggy", "drinks", "beer", "bar", "pub", "maggi", "momos", "ice cream", "dessert", "khana", "nashta", "groceries", "grocery"],
  },
  {
    category: "ACTIVITIES",
    words: ["ticket", "tickets", "entry", "entry fee", "museum", "park", "trek", "trekking", "rafting", "paragliding", "scuba", "diving", "snorkel", "snorkelling", "safari", "tour", "guide", "show", "movie", "club", "cover charge", "water sports", "zipline", "bungee", "skiing", "spa", "massage"],
  },
  {
    category: "SHOPPING",
    words: ["shopping", "souvenir", "souvenirs", "gift", "gifts", "clothes", "market", "bazaar", "cashews", "sweets", "mithai", "medicine", "pharmacy", "chemist", "sim", "recharge", "sunscreen"],
  },
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const MATCHERS = RULES.map((rule) => ({
  category: rule.category,
  // Whole words only, so "barbecue" isn't a bar and "parking" isn't a park
  pattern: new RegExp(
    `(^|[^\\p{L}\\p{N}])(${rule.words.map(escapeRegExp).join("|")})(?=$|[^\\p{L}\\p{N}])`,
    "iu",
  ),
}));

/** The category a title most likely belongs to, or null when nothing fits. */
export function guessCategory(title: string): ExpenseCategoryValue | null {
  const text = title.trim();
  if (text.length < 2) return null;
  for (const matcher of MATCHERS) {
    if (matcher.pattern.test(text)) return matcher.category;
  }
  return null;
}
