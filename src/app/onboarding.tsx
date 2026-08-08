import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { MotiView } from 'moti';
import { useRef, useState } from 'react';
import { Dimensions, FlatList, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { useStore } from '@/lib/store';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    icon: 'map-outline',
    title: 'To-Let signs,\non a map',
    body: 'Every available flat pinned to the building it is actually in — not a list of area names.',
  },
  {
    icon: 'walk-outline',
    title: 'Find what is\naround you',
    body: 'Standing on a road in Dhanmondi? See what is free within a few minutes walk, sorted by distance.',
  },
  {
    icon: 'star-outline',
    title: 'Save it,\nor watch for it',
    body: 'Star the flats worth a second look. Watch an area and hear the moment something opens there.',
  },
  {
    icon: 'home-outline',
    title: 'Own a flat?\nPin it yourself',
    body: 'The same account drops a pin at your building and puts your listing on the map.',
  },
] as const;

type Slide = (typeof SLIDES)[number];

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<Slide>);

/**
 * First run.
 *
 * The motion is driven by scroll position rather than by mounting, which is
 * the whole difference between smooth and stepwise here. A horizontal
 * FlatList mounts several slides eagerly, so entrance animations tied to mount
 * play off-screen — by the time you swipe to slide two it has already finished
 * arriving and the screen simply cuts. Tying it to the scroll offset means
 * each slide assembles itself under your thumb, at whatever speed you swipe,
 * and follows you back if you swipe the other way.
 */
export default function OnboardingScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { completeOnboarding } = useStore();

  const list = useRef<FlatList<Slide>>(null);
  const scrollX = useSharedValue(0);
  const [index, setIndex] = useState(0);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  const finish = () => {
    completeOnboarding();
    router.replace('/(tabs)');
  };

  const next = () => {
    if (index >= SLIDES.length - 1) {
      finish();
      return;
    }
    list.current?.scrollToOffset({ offset: (index + 1) * width, animated: true });
  };

  const last = index >= SLIDES.length - 1;

  return (
    <View style={[styles.container, { backgroundColor: c.canvas, paddingTop: insets.top }]}>
      <Bouncy onPress={finish} style={styles.skip} hitSlop={10}>
        <Text style={[Type.label, { color: c.textMuted }]}>Skip</Text>
      </Bouncy>

      <AnimatedFlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(event) =>
          setIndex(Math.round(event.nativeEvent.contentOffset.x / width))
        }
        keyExtractor={(item) => item.title}
        renderItem={({ item, index: slideIndex }) => (
          <SlideView item={item} index={slideIndex} scrollX={scrollX} />
        )}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space.xl }]}>
        <View style={styles.dots}>
          {SLIDES.map((slide, dotIndex) => (
            <MotiView
              key={slide.title}
              animate={{
                backgroundColor: dotIndex === index ? c.brand : c.border,
                width: dotIndex === index ? 22 : 8,
              }}
              transition={{ type: 'spring', damping: 18, mass: 0.7 }}
              style={styles.dot}
            />
          ))}
        </View>

        <Bouncy onPress={next} haptic="medium" style={[styles.cta, { backgroundColor: c.brand }]}>
          <Text style={[Type.label, { color: c.onBrand }]}>
            {last ? 'Start exploring' : 'Next'}
          </Text>
          <Ionicons name={last ? 'map' : 'arrow-forward'} size={18} color={c.onBrand} />
        </Bouncy>
      </View>
    </View>
  );
}

function SlideView({
  item,
  index,
  scrollX,
}: {
  item: Slide;
  index: number;
  scrollX: SharedValue<number>;
}) {
  const c = useTheme();

  /** The window either side of this slide's own page offset. */
  const range = [(index - 1) * width, index * width, (index + 1) * width];

  const artStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollX.value, range, [0, 1, 0], Extrapolation.CLAMP),
    transform: [
      { scale: interpolate(scrollX.value, range, [0.7, 1, 0.7], Extrapolation.CLAMP) },
      // Drifts slower than the page itself, so the art sits behind the words
      // in depth rather than sliding as one flat sheet.
      { translateX: interpolate(scrollX.value, range, [width * 0.25, 0, -width * 0.25]) },
    ],
  }));

  const copyStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollX.value, range, [0, 1, 0], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(scrollX.value, range, [26, 0, 26], Extrapolation.CLAMP) },
    ],
  }));

  return (
    <View style={[styles.slide, { width }]}>
      <Animated.View style={[styles.art, { backgroundColor: c.brandSoft }, artStyle]}>
        {/* Breathes slowly while it is read, so the screen is never quite
            still. Anything faster reads as a loading spinner. */}
        <MotiView
          from={{ scale: 1 }}
          animate={{ scale: 1.06 }}
          transition={{ type: 'timing', duration: 2200, loop: true, repeatReverse: true }}>
          <Ionicons name={item.icon} size={72} color={c.brandStrong} />
        </MotiView>
      </Animated.View>

      <Animated.View style={[styles.copy, copyStyle]}>
        <Text style={[Type.display, styles.title, { color: c.text }]}>{item.title}</Text>
        <Text style={[Type.body, styles.body, { color: c.textMuted }]}>{item.body}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  skip: { alignSelf: 'flex-end', padding: Space.lg },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.xl,
    gap: Space.lg,
  },
  art: {
    width: 168,
    height: 168,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Space.md,
  },
  copy: { gap: Space.lg },
  title: { textAlign: 'center', lineHeight: 38 },
  body: { textAlign: 'center', lineHeight: 22, maxWidth: 320 },
  footer: { paddingHorizontal: Space.xl, gap: Space.xl },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: Space.sm },
  dot: { height: 8, borderRadius: Radius.pill },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    paddingVertical: Space.lg,
    borderRadius: Radius.md,
  },
});
