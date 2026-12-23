import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInLeft, FadeInRight, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { BudgetSlider } from '@/components/budget-slider';
import { HangingSign, SignLettering } from '@/components/hanging-sign';
import { PaintedStreet } from '@/components/painted-street';
import { Button, StepProgress } from '@/components/ui/kit';
import { WalkRadar } from '@/components/walk-radar';
import { Radius, Space, Type, useTheme } from '@/constants/design';
import { Timing } from '@/constants/motion';
import { AREA_ART } from '@/lib/area-art';
import { AREAS } from '@/lib/areas';
import { formatBudget, matchesFilters } from '@/lib/filters';
import type { Listing } from '@/lib/listings';
import { useLanguage } from '@/hooks/use-language';
import { useStore } from '@/lib/store';
import { getLanguage, msg, plural, t } from '@/lib/i18n';

const STEPS = ['who', 'budget', 'area', 'location'] as const;
type Step = 'welcome' | (typeof STEPS)[number];

/**
 * First run.
 *
 * It used to be four slides describing the app. This asks four questions
 * instead, and every answer is used: tenant type and budget become the map's
 * filters, the area is where the map opens, and location is asked for on the
 * screen that explains it. By the last step the map is already theirs.
 *
 * Someone letting a flat needs none of that, so they branch off on the first
 * screen and go straight to pinning their building.
 */
export default function OnboardingScreen() {
  const router = useRouter();
  const { completeOnboarding, setFocus } = useStore();
  const [step, setStep] = useState<Step>('welcome');
  const [area, setArea] = useState<string | null>(null);
  /** Which way the last move went, so a step leaves the way it came. */
  const [forward, setForward] = useState(true);

  const go = (next: Step, ahead = true) => {
    setForward(ahead);
    setStep(next);
  };

  const back = () => {
    const index = STEPS.indexOf(step as (typeof STEPS)[number]);
    go(index <= 0 ? 'welcome' : STEPS[index - 1], false);
  };

  // Android's back button should undo one answer, not close the app.
  const backRef = useRef(back);
  useEffect(() => {
    backRef.current = back;
  });
  useEffect(() => {
    if (step === 'welcome') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      backRef.current();
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  const finish = (areaName: string | null = area) => {
    const chosen = AREAS.find((candidate) => candidate.name === areaName);
    if (chosen) setFocus({ label: chosen.name, lat: chosen.lat, lng: chosen.lng });
    // The root layout swaps onboarding for the tabs when this flips.
    completeOnboarding();
  };

  const letAFlat = () => {
    completeOnboarding();
    // After the swap, so the map is underneath when they come back.
    setTimeout(() => router.push('/post'), 350);
  };

  if (step === 'welcome') {
    return <Welcome onFind={() => go('who')} onLet={letAFlat} onSignIn={() => router.push('/auth')} />;
  }

  return (
    <Question
      key={step}
      step={step}
      forward={forward}
      area={area}
      onArea={setArea}
      onBack={back}
      onSkip={() => finish()}
      onNext={() => {
        const index = STEPS.indexOf(step);
        if (index === STEPS.length - 1) finish();
        else go(STEPS[index + 1]);
      }}
    />
  );
}

/** Always sign-yellow, in both themes: this screen is the board. */
function Welcome({
  onFind,
  onLet,
  onSignIn,
}: {
  onFind: () => void;
  onLet: () => void;
  onSignIn: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = height < 740;
  // Smaller on a small phone, so it hangs in the sky and not over the rickshaw.
  const board = Math.min(246, width * (compact ? 0.44 : 0.62));
  const { language, choose } = useLanguage();

  return (
    <View style={styles.welcome}>
      <StatusBar style="dark" />

      <View style={[styles.welcomeTop, { paddingTop: insets.top + Space.sm }]}>
        <Text style={[Type.title, { color: INK }]}>WalkToLet</Text>
        <View style={{ flex: 1 }} />
        <Bouncy onPress={() => choose(language === 'en' ? 'bn' : 'en')} hitSlop={12} style={styles.language}>
          <Text style={[Type.label, { color: INK }]}>{language === 'en' ? 'বাংলা' : 'English'}</Text>
        </Bouncy>
        <Bouncy onPress={onSignIn} hitSlop={12}>
          <Text style={[Type.label, { color: INK }]}>{t('Sign in')}</Text>
        </Bouncy>
      </View>

      <View style={styles.scene}>
        <View style={styles.signs}>
          <HangingSign width={board} cord={compact ? 28 : 64} delay={350} swing={11} colors={{ board: INK, cord: INK }}>
            <SignLettering size={board * 0.21} color={SIGN} />
          </HangingSign>
        </View>
        <PaintedStreet width={width} />
      </View>

      <View style={[styles.panel, { paddingBottom: insets.bottom + Space.lg }]}>
        <Text style={[Type.hero, { color: '#FFFFFF' }]} accessibilityRole="header">
          {t('To-Let signs,\nwithout the walk.')}
        </Text>
        <Text style={[Type.body, { color: '#CFCABA' }]}>
          {t('Dhaka’s To-Let boards on one map, each pinned to the gate it hangs on.')}
        </Text>
        <View style={{ gap: Space.xs, marginTop: Space.sm }}>
          <Button label={t('Find a flat')} onPress={onFind} />
          <Bouncy onPress={onLet} style={styles.letButton}>
            <Text style={[Type.label, { color: '#FFFFFF' }]}>{t('I have a flat to let')}</Text>
          </Bouncy>
        </View>
      </View>
    </View>
  );
}

const COPY: Record<(typeof STEPS)[number], { title: string; body: string }> = {
  who: { title: msg('Who’s moving in?'), body: msg('Most owners let to one or the other, so this rules out wasted calls.') },
  budget: { title: msg('What’s your limit?'), body: msg('Monthly rent, before service charge.') },
  area: { title: msg('Where are you looking?'), body: msg('The map opens here. You can roam anywhere after.') },
  location: {
    title: msg('See what’s a walk away'),
    body: msg('With your location on, flats are sorted by how many minutes away they are on foot.'),
  },
};

function Question({
  step,
  forward,
  area,
  onArea,
  onNext,
  onBack,
  onSkip,
}: {
  step: (typeof STEPS)[number];
  forward: boolean;
  area: string | null;
  onArea: (name: string | null) => void;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { filters, setFilters, availableListings, matchingListings } = useStore();
  const [asking, setAsking] = useState(false);
  const Enter = forward ? FadeInRight : FadeInLeft;

  const allowLocation = async () => {
    setAsking(true);
    try {
      await Location.requestForegroundPermissionsAsync();
    } finally {
      setAsking(false);
      // Either answer moves on. Nearby explains itself again if it was a no.
      onNext();
    }
  };

  const showCount = availableListings.length > 0 && (step === 'who' || step === 'budget');

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + Space.sm }}>
      <View style={styles.header}>
        <Bouncy onPress={onBack} hitSlop={12} accessibilityLabel={t('Back')}>
          <Ionicons name="arrow-back" size={24} color={c.text} />
        </Bouncy>
        <StepProgress step={STEPS.indexOf(step)} total={STEPS.length} />
        <Bouncy onPress={onSkip} hitSlop={12}>
          <Text style={[Type.label, { color: c.textMuted }]}>{t('Skip')}</Text>
        </Bouncy>
      </View>

      <Animated.View
        entering={Enter.duration(Timing.base.duration).easing(Timing.base.easing)}
        exiting={FadeOut.duration(90)}
        style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.question}
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View style={{ gap: Space.sm }}>
            <Text style={[Type.display, { color: c.text }]} accessibilityRole="header">
              {t(COPY[step].title)}
            </Text>
            <Text style={[Type.body, { color: c.textMuted }]}>{t(COPY[step].body)}</Text>
          </View>

          {step === 'who' ? (
            <WhoChoice value={filters.tenantType} onChange={(tenantType) => setFilters({ tenantType })} />
          ) : null}

          {step === 'budget' ? (
            <View style={{ gap: Space.xl }}>
              {/* A small phone needs the room for the slider. */}
              {height >= 740 ? (
                <Image source={SUMS} style={[styles.sums, { height: height * 0.26 }]} contentPosition="top" accessible={false} />
              ) : null}
              <Text style={[Type.hero, styles.budget, { color: c.text }]}>
                {formatBudget(filters.maxRent)}
              </Text>
              <BudgetSlider
                value={filters.maxRent}
                onChange={(maxRent) => setFilters({ maxRent })}
                // Before the budget is applied, or the bars would vanish as
                // you drag past them.
                listings={availableListings.filter((listing) =>
                  matchesFilters(listing, { ...filters, maxRent: null })
                )}
              />
            </View>
          ) : null}

          {step === 'area' ? <AreaChoice value={area} onChange={onArea} /> : null}

          {step === 'location' ? (
            <View style={styles.radar}>
              <WalkRadar />
            </View>
          ) : null}
        </ScrollView>
      </Animated.View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space.lg }]}>
        {showCount ? (
          <Text style={[Type.label, styles.count, { color: c.text }]} accessibilityLiveRegion="polite">
            {matchingListings.length === 0
              ? t('Nothing matches yet. You can set an alert.')
              : plural(matchingListings.length, '{n} flat matches so far', '{n} flats match so far')}
          </Text>
        ) : null}

        {step === 'location' ? (
          <>
            <Button label={t('Use my location')} icon="locate" onPress={allowLocation} loading={asking} />
            <Button label={t('Not now')} variant="plain" onPress={onNext} />
          </>
        ) : (
          <Button
            label={step === 'area' && !area ? t('Show me all of Dhaka') : t('Continue')}
            onPress={onNext}
          />
        )}
      </View>
    </View>
  );
}

const SUMS = require('@/assets/art/sums.webp');

const WHO: { key: Listing['tenantType']; title: string; body: string; art: number }[] = [
  { key: 'family', title: msg('A family'), body: msg('Including couples'), art: require('@/assets/art/family.webp') },
  { key: 'bachelor', title: msg('Bachelors'), body: msg('On your own, sharing, or a mess seat'), art: require('@/assets/art/bachelor.webp') },
  { key: 'any', title: msg('Show me everything'), body: msg('I’ll sort it out with the owner'), art: require('@/assets/art/anywhere.webp') },
];

function WhoChoice({
  value,
  onChange,
}: {
  value: Listing['tenantType'];
  onChange: (next: Listing['tenantType']) => void;
}) {
  const c = useTheme();

  return (
    <View style={{ gap: Space.md }} accessibilityRole="radiogroup">
      {WHO.map((option) => {
        const active = option.key === value;
        return (
          <Bouncy
            key={option.key}
            onPress={() => onChange(option.key)}
            haptic="select"
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            style={[
              styles.who,
              {
                backgroundColor: active ? c.brand : c.surface,
                borderColor: active ? c.brand : c.border,
              },
            ]}>
            <Image source={option.art} style={styles.whoArt} accessible={false} />
            <View style={{ flex: 1, paddingVertical: Space.lg }}>
              <Text style={[Type.title, { color: active ? c.onBrand : c.text }]}>{t(option.title)}</Text>
              <Text style={[Type.caption, { color: active ? c.onBrand : c.textMuted }]}>
                {t(option.body)}
              </Text>
            </View>
            <Ionicons
              name={active ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={active ? c.onBrand : c.border}
            />
          </Bouncy>
        );
      })}
    </View>
  );
}

function AreaChoice({ value, onChange }: { value: string | null; onChange: (next: string | null) => void }) {
  const c = useTheme();

  return (
    <View style={styles.areas}>
      {AREAS.map((option) => {
        const active = option.name === value;
        return (
          <Bouncy
            key={option.name}
            onPress={() => onChange(active ? null : option.name)}
            haptic="select"
            accessibilityState={{ selected: active }}
            style={[
              styles.area,
              {
                backgroundColor: active ? c.brand : c.surface,
                borderColor: active ? c.brand : c.border,
              },
            ]}>
            <Image source={AREA_ART[option.name]} style={styles.areaArt} accessible={false} />
            <View style={styles.areaName}>
              <Text style={[Type.label, { color: active ? c.onBrand : c.text }]} numberOfLines={1}>
                {getLanguage() === 'bn' ? option.bangla : option.name}
              </Text>
              <Text style={[styles.bangla, { color: active ? c.onBrand : c.textMuted }]} numberOfLines={1}>
                {getLanguage() === 'bn' ? option.name : option.bangla}
              </Text>
            </View>
          </Bouncy>
        );
      })}
    </View>
  );
}

const INK = '#16130C';
const SIGN = '#FFC91F';

const styles = StyleSheet.create({
  welcome: { flex: 1, backgroundColor: SIGN },
  welcomeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Space.lg,
    paddingHorizontal: Space.xl,
  },
  language: { borderWidth: 1.5, borderColor: INK, borderRadius: Radius.pill, paddingHorizontal: Space.md, paddingVertical: 3 },
  scene: { flex: 1, justifyContent: 'flex-end', overflow: 'hidden' },
  signs: { ...StyleSheet.absoluteFill, alignItems: 'center', paddingTop: Space.xl, zIndex: 1 },
  panel: { backgroundColor: INK, paddingHorizontal: Space.xl, paddingTop: Space.xl, gap: Space.md },
  letButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center' },

  header: { flexDirection: 'row', alignItems: 'center', gap: Space.lg, paddingHorizontal: Space.xl, height: 44 },
  question: { flexGrow: 1, paddingHorizontal: Space.xl, paddingTop: Space.xl, paddingBottom: Space.lg, gap: Space.xl },
  budget: { textAlign: 'center' },
  radar: { flex: 1, justifyContent: 'center' },
  footer: { paddingHorizontal: Space.xl, paddingTop: Space.md, gap: Space.sm },
  count: { textAlign: 'center', paddingBottom: Space.xs },

  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    paddingRight: Space.lg,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  // Stretches with the words beside it, which grow with the reader's text size.
  whoArt: { width: 104, minHeight: 98, alignSelf: 'stretch' },
  sums: { borderRadius: Radius.lg },
  areas: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm },
  area: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  areaArt: { width: '100%', aspectRatio: 16 / 10 },
  areaName: { paddingHorizontal: Space.md, paddingVertical: Space.sm },
  bangla: { fontFamily: 'HindSiliguri_700Bold', fontSize: 13, lineHeight: 21 },
});
