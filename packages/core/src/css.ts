import { Theme, type ThemeColors } from './colors';

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/**
 * The palette as custom properties, for the websites.
 *
 * Each one carries both schemes, so a page follows the system setting without
 * a second stylesheet: `--text`, `--brand-soft`, `--surface-sunken`.
 */
export const themeCss = `:root{color-scheme:light dark;${(
  Object.keys(Theme.light) as (keyof ThemeColors)[]
)
  .map((name) => `--${kebab(name)}:light-dark(${Theme.light[name]},${Theme.dark[name]})`)
  .join(';')}}`;
