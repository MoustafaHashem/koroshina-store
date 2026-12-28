import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ARABIC_INDIC = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

/** Convert Latin digits to Arabic-Indic digits (per Q9: used for prices & percentages) */
export function toArabicDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => ARABIC_INDIC[Number(d)] ?? d);
}

/** Convert Arabic-Indic / Persian digits to Latin digits (for phone & order number normalization) */
export function toLatinDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Format money stored in piasters as Arabic-Indic EGP string, e.g. 39000 -> "٣٩٠ ج.م" */
export function formatEGP(piasters: number): string {
  const egp = Math.round(piasters / 100);
  const formatted = new Intl.NumberFormat("ar-EG", {
    maximumFractionDigits: 0,
  }).format(egp);
  return `${formatted} ج.م`;
}

/** Format plain number with Arabic-Indic digits */
export function formatArabicNumber(n: number): string {
  return new Intl.NumberFormat("ar-EG", {
    maximumFractionDigits: 0,
  }).format(n);
}

/** Normalize Egyptian mobile phone to 01XXXXXXXXX (Latin digits) */
export function normalizeEgyptPhone(raw: string): string {
  const clean = toLatinDigits(raw).replace(/[\s\-()]/g, "");
  if (clean.startsWith("+20")) return "0" + clean.slice(3);
  if (clean.startsWith("20") && clean.length === 12) return "0" + clean.slice(2);
  return clean;
}

export function isValidEgyptPhone(raw: string): boolean {
  return /^01[0125]\d{8}$/.test(normalizeEgyptPhone(raw));
}

/** Normalize Arabic text for tolerant search (أ/إ/آ -> ا, ى -> ي, ة -> ه) */
export function normalizeArabicSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\u064B-\u065F]/g, "")
    .trim();
}

export function formatArabicDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatArabicDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
