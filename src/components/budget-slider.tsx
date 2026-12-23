import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Radius, Space, Type, useTheme } from '@/constants/design';
import { Spring } from '@/constants/motion';
import { BUDGET_STOPS, budgetStopIndex, formatBudget } from '@/lib/filters';
import { formatRentShort, type Listing } from '@/lib/listings';
import { t } from '@/lib/i18n';

const LAST = BUDGET_STOPS.length - 1;
const KNOB = 34;
const BARS = 64;

/**
 * Rent ceiling, dragged against the flats it would cost you.
 *
 * Each bar is how many listings fall in that price step, so the trade is
 * visible while the thumb is still down: pull left and watch the flats drop
 * out. Position lives on the UI thread; React hears only when a stop is
 * crossed, which is also when the phone ticks.
 */
export function BudgetSlider({
  value,
  onChange,
  listings,
}: {
  value: number | null;
  onChange: (next: number | null) => void;
  /** Used for the bars. Pass the flats before the budget filter is applied. */
  listings: Listing[];
}) {
  const c = useTheme();
  const index = budgetStopIndex(value);
  const [width, setWidth] = useState(0);
  const step = width / LAST;

  const x = useSharedValue(0);
  const start = useSharedValue(0);
  const current = useSharedValue(index);

  const counts = useMemo(() => {
    const bins = BUDGET_STOPS.map(() => 0);
    for (const listing of listings) bins[budgetStopIndex(listing.rent)] += 1;
    return bins;
  }, [listings]);
  const tallest = Math.max(1, ...counts);

  const commit = (next: number) => {
    void Haptics.selectionAsync().catch(() => {});
    onChange(BUDGET_STOPS[next]);
  };

  const track = (position: number) => {
    'worklet';
    const clamped = Math.max(0, Math.min(width, position));
    x.set(clamped);
    const next = Math.round(clamped / step);
    if (next !== current.get()) {
      current.set(next);
      scheduleOnRN(commit, next);
    }
  };

  const pan = Gesture.Pan()
    // Lets a vertical scroll that starts on the slider stay a scroll.
    .activeOffsetX([-6, 6])
    .failOffsetY([-14, 14])
    .onStart(() => start.set(x.get()))
    .onUpdate((event) => track(start.get() + event.translationX))
    .onEnd(() => x.set(withSpring(current.get() * step, Spring.settle)));

  const tap = Gesture.Tap().onEnd((event) => {
    track(event.x - KNOB / 2);
    x.set(withSpring(current.get() * step, Spring.settle));
  });

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  // Absolutely positioned and childless, so animating width costs no layout.
  const fill = useAnimatedStyle(() => ({ width: x.get() }));

  const nudge = (by: number) => {
    const next = Math.max(0, Math.min(LAST, index + by));
    if (next === index) return;
    current.set(next);
    x.set(withSpring(next * step, Spring.settle));
    commit(next);
  };

  return (
    <GestureDetector gesture={Gesture.Race(pan, tap)}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t('Highest rent')}
        accessibilityValue={{ text: formatBudget(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        style={styles.wrap}>
        <View style={styles.bars} pointerEvents="none">
          {counts.map((count, bar) => (
            <View
              key={bar}
              style={[
                styles.bar,
                {
                  height: count ? 10 + (count / tallest) * (BARS - 10) : 4,
                  backgroundColor: bar <= index ? c.brand : c.border,
                },
              ]}
            />
          ))}
        </View>

        <View
          style={styles.rail}
          onLayout={(event) => {
            const next = event.nativeEvent.layout.width;
            setWidth(next);
            x.set((index * next) / LAST);
          }}>
          <View style={[styles.line, { backgroundColor: c.border }]} />
          <Animated.View style={[styles.line, { backgroundColor: c.brandStrong }, fill]} />
          <Animated.View
            style={[styles.knob, { backgroundColor: c.surface, borderColor: c.brandStrong }, knob]}
          />
        </View>

        <View style={styles.ends}>
          <Text style={[Type.caption, { color: c.textMuted }]}>{formatRentShort(5000)}</Text>
          <Text style={[Type.caption, { color: c.textMuted }]}>{t('Any')}</Text>
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: Space.sm },
  bars: {
    height: BARS,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    paddingHorizontal: 4,
  },
  bar: { flex: 1, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  rail: { height: KNOB, marginHorizontal: KNOB / 2, marginTop: -KNOB / 2 + 2, justifyContent: 'center' },
  line: { position: 'absolute', left: 0, right: 0, height: 4, borderRadius: Radius.pill },
  knob: {
    position: 'absolute',
    left: -KNOB / 2,
    width: KNOB,
    height: KNOB,
    borderRadius: Radius.pill,
    borderWidth: 3,
  },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});
