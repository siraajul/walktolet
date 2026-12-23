import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { Timing } from '@/constants/motion';

const INK = '#16130C';
const SIGN = '#FFC91F';

/** x, width, height, rooftop detail — on a 390-wide street. */
const BLOCKS = [
  { x: -8, w: 66, h: 118, tank: true },
  { x: 54, w: 50, h: 82, tank: false },
  { x: 100, w: 74, h: 156, tank: true },
  { x: 170, w: 46, h: 98, tank: false },
  { x: 212, w: 80, h: 134, tank: true },
  { x: 288, w: 44, h: 90, tank: false },
  { x: 328, w: 74, h: 170, tank: true },
];

/** Windows that come on one after another, as if people were moving in. */
const LIT = [
  { x: 14, y: 96, delay: 700 },
  { x: 120, y: 62, delay: 950 },
  { x: 146, y: 116, delay: 1500 },
  { x: 232, y: 84, delay: 1150 },
  { x: 262, y: 138, delay: 1800 },
  { x: 346, y: 48, delay: 1300 },
  { x: 374, y: 102, delay: 2050 },
  { x: 68, y: 134, delay: 1650 },
];

export const STREET_HEIGHT = 190;

/**
 * A Dhaka street in silhouette, standing on whatever dark panel is below it.
 * The street itself never moves; only the lights do.
 */
export function StreetScene({ width }: { width: number }) {
  const scale = width / 390;

  return (
    <View style={{ width, height: STREET_HEIGHT * scale }} accessible={false}>
      <Svg width="100%" height="100%" viewBox={`0 0 390 ${STREET_HEIGHT}`}>
        {BLOCKS.map((block) => {
          const top = STREET_HEIGHT - block.h;
          return [
            <Rect key={`b${block.x}`} x={block.x} y={top} width={block.w} height={block.h + 2} fill={INK} />,
            <Rect key={`r${block.x}`} x={block.x - 3} y={top - 3} width={block.w + 6} height={5} fill={INK} />,
            block.tank ? (
              <Rect key={`t${block.x}`} x={block.x + block.w - 26} y={top - 16} width={17} height={14} rx={3} fill={INK} />
            ) : (
              <Path
                key={`a${block.x}`}
                d={`M${block.x + 12} ${top} v-15 M${block.x + 20} ${top} v-19 M${block.x + 28} ${top} v-12`}
                stroke={INK}
                strokeWidth={2}
              />
            ),
          ];
        })}
      </Svg>
      {LIT.map((light) => (
        <Light key={`${light.x}-${light.y}`} {...light} scale={scale} />
      ))}
    </View>
  );
}

function Light({ x, y, delay, scale }: { x: number; y: number; delay: number; scale: number }) {
  const reduced = useReducedMotion();
  const on = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (!reduced) on.set(withDelay(delay, withTiming(1, Timing.quick)));
  }, [reduced, delay, on]);

  const animated = useAnimatedStyle(() => ({ opacity: on.get() }));

  return (
    <Animated.View
      style={[
        styles.light,
        { left: x * scale, top: y * scale, width: 11 * scale, height: 14 * scale },
        animated,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  light: { position: 'absolute', backgroundColor: SIGN, borderRadius: 1.5 },
});
