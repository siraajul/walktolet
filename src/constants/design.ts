import { Platform, useColorScheme } from 'react-native';

/**
 * Design tokens for WalkToLet.
 *
 * Palette choice is driven by the map: OpenStreetMap's base is warm beige with
 * yellow-orange roads and pale blue water. Teal sits opposite that on the wheel,
 * so pins and primary actions stay legible against the map without fighting it.
 * Neutrals are warm-tinted (stone, not slate) to sit comfortably on the beige.
 */
const palette = {
  teal600: '#0D9488',
  teal700: '#0F766E',
  teal50: '#ECFDF9',
  amber500: '#F59E0B',
  rose500: '#E11D48',

  white: '#FFFFFF',
  stone50: '#FAFAF9',
  stone100: '#F5F5F4',
  stone200: '#E7E5E4',
  stone400: '#A8A29E',
  stone500: '#78716C',
  stone800: '#292524',
  stone900: '#1C1917',
  black: '#0C0A09',
} as const;

export type ThemeColors = {
  brand: string;
  brandStrong: string;
  brandSoft: string;
  accent: string;
  danger: string;
  canvas: string;
  surface: string;
  surfaceSunken: string;
  border: string;
  text: string;
  textMuted: string;
  textInverse: string;
  onBrand: string;
};

export const Theme: Record<'light' | 'dark', ThemeColors> = {
  light: {
    brand: palette.teal600,
    brandStrong: palette.teal700,
    brandSoft: palette.teal50,
    accent: palette.amber500,
    danger: palette.rose500,

    /** App background, behind everything. */
    canvas: palette.stone50,
    /** Cards, sheets, raised surfaces. */
    surface: palette.white,
    /** Inset chips, spec tiles, thumbnails. */
    surfaceSunken: palette.stone100,
    border: palette.stone200,

    text: palette.stone900,
    textMuted: palette.stone500,
    textInverse: palette.white,

    /** Text/icons drawn on top of the brand colour. */
    onBrand: palette.white,
  },
  dark: {
    brand: '#2DD4BF',
    brandStrong: '#5EEAD4',
    brandSoft: '#0F2E2A',
    accent: '#FBBF24',
    danger: '#FB7185',

    canvas: palette.black,
    surface: '#1A1715',
    surfaceSunken: '#262220',
    border: '#332E2B',

    text: palette.stone50,
    textMuted: palette.stone400,
    textInverse: palette.stone900,

    onBrand: palette.stone900,
  },
};

export function useTheme(): ThemeColors {
  return Theme[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/**
 * OpenStreetMap vector tiles from OpenFreeMap — no API key, no request limits.
 * Attribution is mandatory and MapLibre renders it automatically.
 *
 * The map is most of the screen, so it has to follow the system theme too;
 * a bright map under dark chrome reads as a rendering bug.
 */
export const MapStyles = {
  light: 'https://tiles.openfreemap.org/styles/bright',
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
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

/**
 * One type scale, used everywhere. Sizes step by roughly 1.25x so hierarchy
 * reads at a glance on a 5-inch screen held at arm's length.
 */
export const Type = {
  display: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  title: { fontSize: 20, fontWeight: '700', letterSpacing: -0.2 },
  price: { fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  body: { fontSize: 15, fontWeight: '500' },
  label: { fontSize: 13, fontWeight: '600' },
  caption: { fontSize: 12, fontWeight: '500' },
  micro: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
} as const;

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
