/**
 * Colours for WalkToLet, on every surface it has.
 *
 * The identity is the thing the app replaces: the painted To-Let board hanging
 * on a gate. Sign yellow, paint black, and a red used the way a sign painter
 * uses it — for the one word that has to be seen.
 *
 * Yellow is a fill, never a text colour: on white it is about 1.5:1. Anything
 * that needs to read as "brand" in text or line form uses `brandStrong`, which
 * is ink on light and yellow on dark.
 */
const palette = {
  sign400: '#FFD54A',
  sign500: '#FFC91F',
  sign50: '#FFF3C7',
  sign950: '#352B08',
  /** Paint black. Every bright fill carries this on top. */
  ink: '#16130C',

  red500: '#D92D20',
  red400: '#FF7A6B',
  red50: '#FDE8E5',
  indigo500: '#3D4FC4',
  indigo400: '#9DAAFF',
  indigo50: '#E8EBFD',
  green600: '#0B7A53',
  green400: '#4FD3A0',
  green50: '#DDF5EA',

  white: '#FFFFFF',
  grey50: '#F6F6F3',
  grey100: '#EDEDE8',
  grey200: '#DEDED7',
  grey500: '#67655D',
  night: '#12110D',
} as const;

export type ThemeColors = {
  /** Fill for the single most important control on a screen. */
  brand: string;
  /** Brand emphasis where a fill will not do: text, icons, outlines. */
  brandStrong: string;
  brandSoft: string;
  onBrand: string;
  /** The board itself — pins, badges, toasts. Inverts against the canvas. */
  board: string;
  onBoard: string;
  /** Category hues — family, bachelor. Colour carries the meaning. */
  family: string;
  familySoft: string;
  bachelor: string;
  bachelorSoft: string;
  /** Fresh, confirmed, safe. */
  good: string;
  goodSoft: string;
  danger: string;
  dangerSoft: string;
  onDanger: string;
  canvas: string;
  surface: string;
  surfaceSunken: string;
  border: string;
  text: string;
  textMuted: string;
};

export const Theme: Record<'light' | 'dark', ThemeColors> = {
  light: {
    brand: palette.sign500,
    brandStrong: palette.ink,
    brandSoft: palette.sign50,
    onBrand: palette.ink,
    board: palette.ink,
    onBoard: palette.white,
    family: palette.indigo500,
    familySoft: palette.indigo50,
    bachelor: palette.green600,
    bachelorSoft: palette.green50,
    good: palette.green600,
    goodSoft: palette.green50,
    danger: palette.red500,
    dangerSoft: palette.red50,
    onDanger: palette.white,
    canvas: palette.grey50,
    surface: palette.white,
    surfaceSunken: palette.grey100,
    border: palette.grey200,
    text: palette.ink,
    textMuted: palette.grey500,
  },
  dark: {
    brand: palette.sign500,
    brandStrong: palette.sign400,
    brandSoft: palette.sign950,
    onBrand: palette.ink,
    board: '#F4F1E6',
    onBoard: palette.ink,
    family: palette.indigo400,
    familySoft: '#20254A',
    bachelor: palette.green400,
    bachelorSoft: '#0E3426',
    good: palette.green400,
    goodSoft: '#0E3426',
    danger: palette.red400,
    dangerSoft: '#41190F',
    onDanger: palette.ink,
    canvas: palette.night,
    surface: '#1D1B16',
    surfaceSunken: '#29261F',
    border: '#3A362C',
    text: '#F7F5EC',
    textMuted: '#ABA796',
  },
};

/** Category hue per tenant type, so the eye sorts listings before reading. */
export function tenantColor(
  tenantType: 'family' | 'bachelor' | 'any',
  c: ThemeColors
): { fg: string; bg: string } {
  if (tenantType === 'family') return { fg: c.family, bg: c.familySoft };
  if (tenantType === 'bachelor') return { fg: c.bachelor, bg: c.bachelorSoft };
  return { fg: c.text, bg: c.surfaceSunken };
}
