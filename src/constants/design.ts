import { Platform, type TextStyle, useColorScheme } from 'react-native';

import { getLanguage } from '@/lib/i18n';

/**
 * Design tokens for WalkToLet.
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

export function useTheme(): ThemeColors {
  return Theme[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/**
 * OpenStreetMap vector tiles from OpenFreeMap — no API key, no request limits.
 * Attribution is mandatory and MapLibre renders it automatically.
 *
 * Positron is nearly colourless on purpose. The default OSM style paints roads
 * yellow, which is exactly the colour of a selected sign; on grey, the only
 * colour on the map is a flat you could rent.
 */
export const MapStyles = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
} as const;

export function useMapStyle(): string {
  return MapStyles[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/** 4pt grid. */
export const Space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  pill: 999,
} as const;

/** Loaded in the root layout. Bricolage has the slight wobble of sign lettering. */
export const Font = {
  medium: 'BricolageGrotesque_500Medium',
  bold: 'BricolageGrotesque_700Bold',
  heavy: 'BricolageGrotesque_800ExtraBold',
  /** Bengali display, for the board's second language. */
  bangla: 'HindSiliguri_700Bold',
  banglaMedium: 'HindSiliguri_500Medium',
} as const;

/**
 * One type scale. Weight lives in the family name rather than `fontWeight`:
 * Android synthesises a fake bold when both are set on a custom font.
 */
const LATIN = {
  hero: { fontFamily: Font.heavy, fontSize: 42, lineHeight: 44, letterSpacing: -1.4 },
  display: { fontFamily: Font.heavy, fontSize: 31, lineHeight: 35, letterSpacing: -0.8 },
  title: { fontFamily: Font.bold, fontSize: 21, lineHeight: 26, letterSpacing: -0.3 },
  price: { fontFamily: Font.heavy, fontSize: 20, lineHeight: 25, letterSpacing: -0.4 },
  body: { fontFamily: Font.medium, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: Font.bold, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: Font.medium, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: Font.bold, fontSize: 12, lineHeight: 16 },
} as const;

/**
 * The same steps for Bangla. Its letters hang from a headline and stack signs
 * above and below, so they need taller lines and no tightening.
 */
const BANGLA: Record<keyof typeof LATIN, TextStyle> = {
  hero: { fontFamily: Font.bangla, fontSize: 38, lineHeight: 54 },
  display: { fontFamily: Font.bangla, fontSize: 28, lineHeight: 41 },
  title: { fontFamily: Font.bangla, fontSize: 20, lineHeight: 30 },
  price: { fontFamily: Font.bangla, fontSize: 20, lineHeight: 28 },
  body: { fontFamily: Font.banglaMedium, fontSize: 16, lineHeight: 25 },
  label: { fontFamily: Font.bangla, fontSize: 15, lineHeight: 23 },
  caption: { fontFamily: Font.banglaMedium, fontSize: 13, lineHeight: 20 },
  micro: { fontFamily: Font.bangla, fontSize: 12, lineHeight: 18 },
};

const step = (name: keyof typeof LATIN): TextStyle =>
  getLanguage() === 'bn' ? BANGLA[name] : LATIN[name];

/** Read while rendering, never in a StyleSheet: it follows the language. */
export const Type = {
  get hero() {
    return step('hero');
  },
  get display() {
    return step('display');
  },
  get title() {
    return step('title');
  },
  get price() {
    return step('price');
  },
  get body() {
    return step('body');
  },
  get label() {
    return step('label');
  },
  get caption() {
    return step('caption');
  },
  get micro() {
    return step('micro');
  },
};

/**
 * Shadows are deliberately soft and low-contrast — a map screen already has a
 * lot of visual noise, so cards should lift off it without punching a hole.
 */
export const Shadow = {
  card: Platform.select({
    ios: {
      shadowColor: '#0C0A09',
      shadowOpacity: 0.12,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
    },
    default: { elevation: 6 },
  }),
  float: Platform.select({
    ios: {
      shadowColor: '#0C0A09',
      shadowOpacity: 0.16,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 8 },
    },
    default: { elevation: 10 },
  }),
} as const;
