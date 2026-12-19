import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CURRENCY_LOCALES: Record<string, { locale: string; symbol: string }> = {
  INR: { locale: "en-IN", symbol: "₹" },
  USD: { locale: "en-US", symbol: "$" },
  EUR: { locale: "de-DE", symbol: "€" },
  GBP: { locale: "en-GB", symbol: "£" },
  THB: { locale: "th-TH", symbol: "฿" },
  AED: { locale: "en-AE", symbol: "AED " },
  SGD: { locale: "en-SG", symbol: "S$" },
  JPY: { locale: "ja-JP", symbol: "¥" },
  AUD: { locale: "en-AU", symbol: "A$" },
  CAD: { locale: "en-CA", symbol: "C$" },
  MYR: { locale: "ms-MY", symbol: "RM" },
  VND: { locale: "vi-VN", symbol: "₫" },
  IDR: { locale: "id-ID", symbol: "Rp" },
};

/**
 * Formats an integer minor-unit amount (e.g. paise/cents) into a readable currency string.
 */
export function formatMinorCurrency(
  amountMinor: number,
  currency: string = "INR",
  options?: { showSign?: boolean },
): string {
  const config = CURRENCY_LOCALES[currency] ?? {
    locale: "en-IN",
    symbol: `${currency} `,
  };
  const isNegative = amountMinor < 0;
  const absMajor = Math.abs(amountMinor) / 100;

  const formatted = new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: currency in CURRENCY_LOCALES ? currency : "INR",
    minimumFractionDigits: absMajor % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(absMajor);

  if (isNegative) {
    return `-${formatted}`;
  }
  if (options?.showSign && amountMinor > 0) {
    return `+${formatted}`;
  }
  return formatted;
}

/**
 * Converts a major currency string/number (e.g. "1250.50") to integer minor units (125050).
 * Uses string/decimal-safe parsing to avoid floating-point drift.
 */
export function majorToMinor(value: string | number): number {
  const str = String(value).trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(str)) {
    const num = Number(str);
    if (!Number.isFinite(num)) {
      throw new Error(`Invalid monetary amount: ${value}`);
    }
    return Math.round(num * 100);
  }
  const negative = str.startsWith("-");
  const clean = negative ? str.slice(1) : str;
  const [whole, frac = ""] = clean.split(".");
  const paddedFrac = (frac + "00").slice(0, 2);
  const minor = parseInt(whole, 10) * 100 + parseInt(paddedFrac, 10);
  return negative ? -minor : minor;
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    // By character, so an emoji is not cut in half
    .map((part) => Array.from(part)[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatShortDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateRange(
  start: Date | string,
  end: Date | string,
): string {
  const s = typeof start === "string" ? new Date(start) : start;
  const e = typeof end === "string" ? new Date(end) : end;
  const sameYear = s.getFullYear() === e.getFullYear();
  const startFmt = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(s);
  const endFmt = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(e);
  return `${startFmt} – ${endFmt}`;
}

const AVATAR_COLORS = [
  "bg-[#d7e3f5] text-[#1d4788]",
  "bg-[#d3eadf] text-[#075a3e]",
  "bg-[#ffe9ae] text-[#5c4300]",
  "bg-[#f8dcd5] text-[#94260f]",
  "bg-[#d2e9ef] text-[#095a72]",
  "bg-[#eadcf1] text-[#643079]",
];

export function getAvatarColorClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}
