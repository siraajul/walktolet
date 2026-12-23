import { AREAS } from './areas';

export type Language = 'en' | 'bn';

const BANGLA = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/** Numerals in the reader's script. Not for phone numbers: those are dialled. */
export function digitsIn(language: Language, value: string | number): string {
  const text = String(value);
  return language === 'bn' ? text.replace(/\d/g, (digit) => BANGLA[Number(digit)]) : text;
}

/** `৳42,000`, or `৳৪২,০০০` with lakhs grouped the local way. */
export function takaIn(language: Language, amount: number): string {
  return `৳${digitsIn(language, amount.toLocaleString(language === 'bn' ? 'en-IN' : 'en-US'))}`;
}

/**
 * An area name in the reader's language, or null for one we do not know.
 *
 * Owners type areas in English ("Dhanmondi 27"), so only the neighbourhood is
 * translated and whatever follows it is kept.
 */
export function areaNameIn(language: Language, label: string): string | null {
  if (language === 'en') return label;
  const area = AREAS.find((place) => label.toLowerCase().startsWith(place.name.toLowerCase()));
  if (!area) return null;
  const rest = label.slice(area.name.length).replace(/\bsector\b/i, 'সেক্টর');
  return digitsIn(language, area.bangla + rest);
}
