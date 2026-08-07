import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

/**
 * Generates every app icon and splash asset from one vector source.
 *
 * The mark is a map pin with a house knocked out of it — "a home you can find
 * on a map", which is the whole product in one shape. It is drawn as solid
 * silhouette rather than line art because Android shrinks the launcher icon to
 * roughly 48dp, where strokes below ~6% of the canvas disappear entirely.
 */
const BRAND = '#0D9488';
const BRAND_DARK = '#0F766E';
const OUT = 'assets/images';

/**
 * Pin + house on a 1024 grid.
 *
 * The house is masked out of the pin so the background shows through, and the
 * door is punched back *in* as solid `fill` — that inversion is what stops the
 * house reading as a plain box at small sizes. Geometry is kept clear of the
 * taper so roof eaves never touch the pin edge.
 */
function mark(fill) {
  return `
    <defs>
      <mask id="house">
        <rect width="1024" height="1024" fill="white"/>
        <path d="M512 296 L648 410 L376 410 Z" fill="black"/>
        <rect x="412" y="410" width="200" height="152" rx="14" fill="black"/>
      </mask>
    </defs>

    <!-- teardrop: circular head fused with a tapered tip -->
    <g mask="url(#house)">
      <circle cx="512" cy="424" r="250" fill="${fill}"/>
      <path d="M512 884 L356 566 L668 566 Z" fill="${fill}"/>
    </g>

    <!-- doorway, punched back in so the house reads as enterable -->
    <path d="M482 562 L482 500 Q512 476 542 500 L542 562 Z" fill="${fill}"/>
  `;
}

function svg({ size = 1024, background = null, rounded = false, scale = 1, body }) {
  const bg = background
    ? rounded
      ? `<rect width="1024" height="1024" rx="224" fill="url(#bg)"/>`
      : `<rect width="1024" height="1024" fill="url(#bg)"/>`
    : '';

  const offset = (1024 - 1024 * scale) / 2;

  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${BRAND}"/>
          <stop offset="100%" stop-color="${BRAND_DARK}"/>
        </linearGradient>
      </defs>
      ${bg}
      <g transform="translate(${offset} ${offset}) scale(${scale})">${body}</g>
    </svg>
  `);
}

async function write(name, buffer, size) {
  await sharp(buffer).resize(size, size).png().toFile(`${OUT}/${name}`);
  console.log(`  ${name.padEnd(34)} ${size}x${size}`);
}

mkdirSync(OUT, { recursive: true });
console.log('Generating assets…');

// iOS / root icon: full-bleed gradient, Apple applies its own corner mask.
await write(
  'icon.png',
  svg({ background: true, scale: 0.68, body: mark('#FFFFFF') }),
  1024
);

// Web favicon: same art, tiny.
await write(
  'favicon.png',
  svg({ background: true, rounded: true, scale: 0.7, body: mark('#FFFFFF') }),
  96
);

// Android adaptive icon. The launcher crops to a circle and animates the
// layers. The pin art fills roughly half its own box, so a >1 scale is what
// actually lands it near the recommended content size inside the 66% safe zone.
await write(
  'android-icon-foreground.png',
  svg({ scale: 1.15, body: mark('#FFFFFF') }),
  432
);
await write(
  'android-icon-background.png',
  svg({ background: true, body: '' }),
  432
);
// Themed icons tint a single-colour layer, so this one must be flat white.
await write(
  'android-icon-monochrome.png',
  svg({ scale: 1.15, body: mark('#FFFFFF') }),
  432
);

// Splash mark: transparent, Expo centres it on the configured background.
await write('splash-icon.png', svg({ scale: 0.86, body: mark('#FFFFFF') }), 512);
await write('splash-icon-dark.png', svg({ scale: 0.86, body: mark('#FFFFFF') }), 512);

console.log('Done.');
