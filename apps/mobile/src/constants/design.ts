import { Platform, type TextStyle, useColorScheme } from 'react-native';

import { Theme, type ThemeColors } from '@walktolet/core/colors';

import { getLanguage } from '@/lib/i18n';

export { Theme, tenantColor, type ThemeColors } from '@walktolet/core/colors';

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
