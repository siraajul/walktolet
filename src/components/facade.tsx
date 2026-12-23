import { memo } from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

/**
 * A drawn Dhaka apartment block, varied by listing.
 *
 * It stands in for a missing photo. Stock imagery would be a lie about a real
 * flat, and a grey icon says nothing; a drawing is obviously a drawing, and it
 * still tells two listings apart at a glance.
 */
const PALETTES = [
  { sky: '#F9D9A8', wall: '#C8553D', trim: '#8E3524', glass: '#FFF1D6' },
  { sky: '#BFE0DC', wall: '#2F7F79', trim: '#1D5551', glass: '#E9FAF6' },
  { sky: '#FBE38E', wall: '#E9A23B', trim: '#A66A12', glass: '#FFF8E0' },
  { sky: '#CFD6F6', wall: '#4C5FB8', trim: '#303E85', glass: '#EEF1FF' },
  { sky: '#E3DCCB', wall: '#8D8468', trim: '#5E5742', glass: '#F9F5E8' },
] as const;

function seedOf(id: string): number {
  let hash = 7;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

export const Facade = memo(function Facade({ id }: { id: string }) {
  const seed = seedOf(id);
  const p = PALETTES[seed % PALETTES.length];
  const floors = 3 + (seed % 2);
  const height = floors * 27 + 6;
  const top = 128 - height;

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 200 140"
      // Fills any frame the way a photo would; the building is centred so the
      // crop only ever loses sky and neighbours.
      preserveAspectRatio="xMidYMax slice">
      <Rect x={-200} y={-200} width={600} height={400} fill={p.sky} />
      <Circle cx={seed % 2 ? 162 : 38} cy={30} r={13} fill={p.glass} />

      {/* Neighbours, close enough to touch */}
      <Rect x={-60} y={66} width={104} height={80} fill={p.wall} opacity={0.35} />
      <Rect x={158} y={52} width={110} height={90} fill={p.wall} opacity={0.35} />

      {/* Water tank and rooftop rods waiting for the next floor */}
      <Rect x={114} y={top - 15} width={22} height={13} rx={3} fill={p.trim} />
      <Path
        d={`M64 ${top} v-9 M72 ${top} v-12 M80 ${top} v-8`}
        stroke={p.trim}
        strokeWidth={1.6}
      />
      <Rect x={50} y={top} width={100} height={height + 14} fill={p.wall} />
      <Rect x={46} y={top - 3} width={108} height={6} rx={1} fill={p.trim} />

      {Array.from({ length: floors }, (_, floor) => {
        const y = top + 9 + floor * 27;
        const laundry = (seed >> floor) % 3 === 0;
        return [
          <Rect key={`w${floor}`} x={58} y={y} width={17} height={15} rx={1.5} fill={p.glass} />,
          <Line key={`m${floor}`} x1={66.5} x2={66.5} y1={y} y2={y + 15} stroke={p.wall} strokeWidth={1.4} />,
          <Rect key={`d${floor}`} x={92} y={y - 1} width={42} height={19} fill={p.trim} />,
          <Rect key={`g${floor}`} x={106} y={y + 1} width={13} height={17} fill={p.glass} opacity={0.9} />,
          <Path
            key={`r${floor}`}
            d={`M90 ${y + 10} h46 M90 ${y + 18} h46 M94 ${y + 10} v8 M102 ${y + 10} v8 M110 ${y + 10} v8 M118 ${y + 10} v8 M126 ${y + 10} v8 M134 ${y + 10} v8`}
            stroke={p.glass}
            strokeWidth={1.3}
          />,
          laundry ? (
            <Path key={`l${floor}`} d={`M94 ${y + 2} h8 v7 h-8 z`} fill="#D92D20" />
          ) : null,
        ];
      })}

      <Rect x={-200} y={128} width={600} height={60} fill={p.trim} />
    </Svg>
  );
});
