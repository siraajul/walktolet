import { Platform, useColorScheme } from 'react-native';

/**
 * Design tokens for WalkToLet.
 *
 * The palette is loud on purpose. A to-let app competes with a handwritten
 * sign taped to a gate, and the muted version of this read as filing software
 * — correct, and completely forgettable. Colour is now doing three jobs:
 * hierarchy, category, and energy.
 *
 * It still has to survive the map. OpenStreetMap's base is warm beige with
 * yellow-orange roads and pale blue water, so the brand sits opposite that on
 * the wheel — but saturated rather than dusty, and paired with a near-black
 * ink so bright fills can carry dark text at full contrast instead of the
 * washed-out white-on-pastel that makes bright UI look cheap.
 */
const palette = {
  /** Electric mint — the brand. Reads at a glance over beige and over dark. */
  mint400: '#2EE6B6',
  mint500: '#00D1A0',
  mint600: '#00A882',
  mint50: '#D7FFF4',
  mint950: '#06332A',
  /** Ink used on top of bright fills. Near-black, faintly green. */
  ink: '#05221B',

  /** Category and emphasis hues. Each one means something specific. */
  amber400: '#FFC24D',
  amber500: '#FFAA00',
  amber50: '#FFF4DB',
  violet400: '#9B87FF',
  violet500: '#7C5CFF',
  violet50: '#EFEBFF',
  sky400: '#5CBDFF',
  sky500: '#1E9BFF',
  sky50: '#E1F2FF',
  coral400: '#FF7A7E',
  coral500: '#FF4D57',
  coral50: '#FFE7E8',

  white: '#FFFFFF',
  stone50: '#FAFAF9',
  stone100: '#F4F4F2',
  stone200: '#E6E5E2',
  stone400: '#A8A29E',
  stone500: '#78716C',
  stone900: '#1C1917',
  black: '#080B0A',
} as const;

export type ThemeColors = {
  brand: string;
  brandStrong: string;
  brandSoft: string;
  accent: string;
  accentSoft: string;
  /** Category hues — family, bachelor, either. Colour carries the meaning. */
  violet: string;
  violetSoft: string;
  sky: string;
  skySoft: string;
  danger: string;
  dangerSoft: string;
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
    brand: palette.mint500,
    brandStrong: palette.mint600,
    brandSoft: palette.mint50,
    accent: palette.amber500,
    accentSoft: palette.amber50,
    violet: palette.violet500,
    violetSoft: palette.violet50,
    sky: palette.sky500,
    skySoft: palette.sky50,
    danger: palette.coral500,
    dangerSoft: palette.coral50,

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

    /**
     * Text and icons on top of the brand fill. Dark, not white: white on a
     * bright mint is about 2:1 contrast, which is the exact thing that makes
     * saturated interfaces look washed out and unreadable in sunlight.
     */
    onBrand: palette.ink,
  },
  dark: {
    brand: palette.mint400,
    brandStrong: palette.mint400,
    brandSoft: palette.mint950,
    accent: palette.amber400,
    accentSoft: '#3A2C08',
    violet: palette.violet400,
    violetSoft: '#241C4D',
    sky: palette.sky400,
    skySoft: '#0B2C47',
    danger: palette.coral400,
    dangerSoft: '#3D1B1E',

    canvas: palette.black,
    surface: '#131A18',
    surfaceSunken: '#1C2523',
    border: '#2A3532',

    text: palette.stone50,
    textMuted: palette.stone400,
    textInverse: palette.stone900,

    onBrand: palette.ink,
  },
};

/** Category hue per tenant type, so the eye sorts listings before reading. */
export function tenantColor(
  tenantType: 'family' | 'bachelor' | 'any',
  c: ThemeColors
): { fg: string; bg: string } {
  if (tenantType === 'family') return { fg: c.violet, bg: c.violetSoft };
  if (tenantType === 'bachelor') return { fg: c.sky, bg: c.skySoft };
  return { fg: c.accent, bg: c.accentSoft };
}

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
