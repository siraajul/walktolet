import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MotiView } from 'moti';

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

export default function OnboardingScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { completeOnboarding } = useStore();

  const list = useRef<FlatList>(null);
  const [index, setIndex] = useState(0);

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

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  return (
    <View style={[styles.container, { backgroundColor: c.canvas, paddingTop: insets.top }]}>
      <Bouncy onPress={finish} style={styles.skip} hitSlop={10}>
        <Text style={[Type.label, { color: c.textMuted }]}>Skip</Text>
      </Bouncy>

      <FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        keyExtractor={(item) => item.title}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            {/* The art breathes rather than sitting dead while it is read.
                Slow and shallow: anything faster reads as a loading spinner. */}
            <MotiView
              from={{ scale: 0.82, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 14, mass: 0.9 }}
              style={[styles.art, { backgroundColor: c.brandSoft }]}>
              <MotiView
                from={{ scale: 1 }}
                animate={{ scale: 1.06 }}
                transition={{ type: 'timing', duration: 2200, loop: true, repeatReverse: true }}>
                <Ionicons name={item.icon} size={72} color={c.brandStrong} />
              </MotiView>
            </MotiView>

            <MotiView
              from={{ opacity: 0, translateY: 16 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 320, delay: 120 }}>
              <Text style={[Type.display, styles.title, { color: c.text }]}>{item.title}</Text>
            </MotiView>

            <MotiView
              from={{ opacity: 0, translateY: 16 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 320, delay: 220 }}>
              <Text style={[Type.body, styles.body, { color: c.textMuted }]}>{item.body}</Text>
            </MotiView>
          </View>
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
            {index >= SLIDES.length - 1 ? 'Start exploring' : 'Next'}
          </Text>
          <Ionicons name="arrow-forward" size={18} color={c.onBrand} />
        </Bouncy>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  skip: { alignSelf: 'flex-end', padding: Space.lg },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: Space.xl, gap: Space.lg },
  art: {
    width: 168,
    height: 168,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Space.md,
  },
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
