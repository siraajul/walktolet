/**
 * A drawn Dhaka apartment block, varied by listing.
 *
 * It stands in for a missing photo. Stock imagery would be a lie about a real
 * flat, and a grey icon says nothing; a drawing is obviously a drawing, and it
 * still tells two listings apart at a glance. The phone app draws the same
 * building from the same id; here it wears the inks the street is printed in.
 */
const INK = '#16130C';
const LINE = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: 'round' } as const;

const PALETTES = [
  { sky: '#EFBCB6', wall: '#F9ECD2', trim: '#D8432B', glass: '#1E5A5C', far: '#1E5A5C' },
  { sky: '#F2B53C', wall: '#2B6E6E', trim: '#F9ECD2', glass: '#16130C', far: '#EFBCB6' },
  { sky: '#1E5A5C', wall: '#EFBCB6', trim: '#D8432B', glass: '#FFC91F', far: '#0D2B2E' },
  { sky: '#F9ECD2', wall: '#D8432B', trim: '#F9ECD2', glass: '#16130C', far: '#EFBCB6' },
  { sky: '#BFD8CF', wall: '#F2B53C', trim: '#1E5A5C', glass: '#F9ECD2', far: '#F9ECD2' },
] as const;

function seedOf(id: string): number {
  let hash = 7;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

export function Facade({ id }: { id: string }) {
  const seed = seedOf(id);
  const p = PALETTES[seed % PALETTES.length];
  const floors = 3 + (seed % 2);
  const height = floors * 27 + 6;
  const top = 128 - height;

  return (
    <svg aria-hidden="true"
      width="100%"
      height="100%"
      viewBox="0 0 200 140"
      // Fills any frame the way a photo would; the building is centred so the
      // crop only ever loses sky and neighbours.
      preserveAspectRatio="xMidYMax slice">
      <rect x={-200} y={-200} width={600} height={400} fill={p.sky} />
      <circle cx={seed % 2 ? 176 : 24} cy={26} r={11} fill={p.trim} />

      {/* Neighbours, close enough to touch */}
      <rect x={-60} y={66} width={100} height={80} fill={p.far} {...LINE} />
      <rect x={161} y={52} width={110} height={90} fill={p.far} {...LINE} />

      {/* Water tank and rooftop rods waiting for the next floor */}
      <rect x={114} y={top - 17} width={20} height={15} rx={3} fill={INK} />
      <path d={`M118 ${top - 12} h12`} stroke={p.sky} strokeWidth={1.2} />
      <path d={`M62 ${top} v-10 M67 ${top} v-13 M72 ${top} v-9 M86 ${top} v-12 M91 ${top} v-9`} stroke={INK} strokeWidth={1.6} />
      <rect x={50} y={top} width={100} height={height + 14} fill={p.wall} {...LINE} />
      <path d={`M140 ${top + 4} V130`} stroke={INK} strokeWidth={12} opacity={0.14} />
      <rect x={46} y={top - 3} width={108} height={6} rx={1} fill={p.trim} {...LINE} />

      {Array.from({ length: floors }, (_, floor) => {
        const y = top + 9 + floor * 27;
        const laundry = (seed >> floor) % 3 !== 1;
        return [
          <rect key={`w${floor}`} x={58} y={y} width={18} height={15} fill={p.glass} {...LINE} />,
          <path key={`m${floor}`} d={`M67 ${y} v15 M55 ${y - 2.5} h24`} {...LINE} />,
          <rect key={`d${floor}`} x={91} y={y - 2} width={44} height={20} fill={INK} />,
          <rect key={`g${floor}`} x={96} y={y} width={11} height={18} fill={p.trim} />,
          laundry ? (
            <path key={`l${floor}`} d={`M112 ${y} h8 v8 h-8 z M122 ${y} h6 v6 h-6 z`} fill={floor % 2 ? '#EFBCB6' : '#FFC91F'} />
          ) : null,
          <rect key={`b${floor}`} x={88} y={y + 9} width={50} height={9} fill={p.wall} {...LINE} />,
          <path
            key={`r${floor}`}
            d={`M94 ${y + 9} v9 M100 ${y + 9} v9 M106 ${y + 9} v9 M112 ${y + 9} v9 M118 ${y + 9} v9 M124 ${y + 9} v9 M130 ${y + 9} v9`}
            stroke={INK}
            strokeWidth={1.2}
          />,
        ];
      })}

      <path d="M-200 62 Q30 84 200 58 T500 60" fill="none" stroke={INK} strokeWidth={1.2} />
      <rect x={-200} y={129} width={600} height={60} fill={INK} />
    </svg>
  );
}
