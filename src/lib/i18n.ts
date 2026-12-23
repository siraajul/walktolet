import { BN } from '@/lib/bn';

/**
 * Two languages, chosen by the person rather than only by the phone.
 *
 * The English sentence is the key. Screens stay readable, a sentence missing
 * its Bangla shows in English instead of as a code, and a test walks the
 * source to make sure none is missing.
 *
 * The language is a module value, not context, because plain functions build
 * sentences too. The root layout remounts the tree when it changes.
 */
export type Language = 'en' | 'bn';

let current: Language = 'en';

export const getLanguage = () => current;

/** Only for the root: everyone else goes through `useLanguage`. */
export function applyLanguage(language: Language) {
  current = language;
}

const BANGLA = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/** Numerals in the reader's script. Not for phone numbers: those are dialled. */
export function digits(value: string | number): string {
  const text = String(value);
  return current === 'bn' ? text.replace(/\d/g, (digit) => BANGLA[Number(digit)]) : text;
}

/**
 * The sentence in the reader's language, with `{name}` filled in. Numbers get
 * local numerals; strings are left alone, because an email or a phone number
 * has to stay as it is.
 */
export function t(text: string, values?: Record<string, string | number>): string {
  const sentence = current === 'bn' ? (BN[text] ?? text) : text;
  if (!values) return sentence;
  return sentence.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = values[name] ?? '';
    return typeof value === 'number' ? digits(value) : value;
  });
}

/** Marks a sentence kept in a constant, to be passed through `t` on screen. */
export const msg = (text: string) => text;

/** `plural(2, '{n} flat', '{n} flats')`. Bangla has one form, so both map to it. */
export function plural(n: number, one: string, many: string): string {
  return t(n === 1 ? one : many, { n });
}

/** `৳42,000`, or `৳৪২,০০০` with lakhs grouped the local way. */
export function taka(amount: number): string {
  return `৳${digits(amount.toLocaleString(current === 'bn' ? 'en-IN' : 'en-US'))}`;
}

export function shortDate(date: Date): string {
  return date.toLocaleDateString(current === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short' });
}
