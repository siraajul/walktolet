import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

/**
 * Generates every app icon and splash asset from one vector source.
 *
 * The mark is a To-Let board hanging from a nail, with a house cut out of it
 * and a map pin's point underneath — the sign on the gate, on a map. It is
 * drawn as a solid silhouette rather than line art because Android shrinks the
 * launcher icon to roughly 48dp, where strokes below ~6% of the canvas
 * disappear entirely.
 */
const SIGN = '#FFC91F';
const PAINT = '#16130C';
const OUT = 'assets/images';

/** Board, cords and nail on a 1024 grid. Tilted, because hung signs never sit straight. */
function mark(fill) {
  return `
    <defs>
      <mask id="house">
        <rect width="1024" height="1024" fill="white"/>
        <path d="M512 448 L650 562 L374 562 Z" fill="black" stroke="black" stroke-width="22" stroke-linejoin="round"/>
        <rect x="412" y="556" width="200" height="140" rx="12" fill="black"/>
      </mask>
    </defs>

    <g transform="rotate(-5 512 190)">
      <path d="M512 190 L300 410 M512 190 L724 410" stroke="${fill}" stroke-width="34" stroke-linecap="round" fill="none"/>
      <circle cx="512" cy="184" r="42" fill="${fill}"/>
      <g mask="url(#house)">
        <rect x="204" y="392" width="616" height="372" rx="64" fill="${fill}"/>
        <path d="M424 750 L600 750 L512 872 Z" fill="${fill}" stroke="${fill}" stroke-width="20" stroke-linejoin="round"/>
      </g>
      <!-- doorway, painted back in so the house reads as enterable -->
      <path d="M480 698 L480 634 Q512 606 544 634 L544 698 Z" fill="${fill}"/>
    </g>
  `;
}

function svg({ size = 1024, background = null, rounded = false, scale = 1, body }) {
  const bg = background
    ? rounded
      ? `<rect width="1024" height="1024" rx="224" fill="${SIGN}"/>`
      : `<rect width="1024" height="1024" fill="${SIGN}"/>`
    : '';

  const offset = (1024 - 1024 * scale) / 2;

  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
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

// iOS / root icon: full-bleed sign yellow, Apple applies its own corner mask.
await write(
  'icon.png',
  svg({ background: true, scale: 0.98, body: mark(PAINT) }),
  1024
);

// Web favicon: same art, tiny.
await write(
  'favicon.png',
  svg({ background: true, rounded: true, scale: 1, body: mark(PAINT) }),
  96
);

// Android adaptive icon. The launcher crops to a circle and animates the
// layers. The 0.9 scale keeps
// the nail and the board's corners inside the 66% safe zone.
await write(
  'android-icon-foreground.png',
  svg({ scale: 0.9, body: mark(PAINT) }),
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
  svg({ scale: 0.9, body: mark('#FFFFFF') }),
  432
);

// Splash mark: transparent, Expo centres it on the configured background.
await write('splash-icon.png', svg({ scale: 0.86, body: mark(PAINT) }), 512);
await write('splash-icon-dark.png', svg({ scale: 0.86, body: mark(SIGN) }), 512);

console.log('Done.');
