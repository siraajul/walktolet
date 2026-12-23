import { Ionicons } from '@expo/vector-icons';
import { type ReactNode, type Ref, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Bouncy } from '@/components/bouncy';
import { Radius, Shadow, Space, Type, useTheme } from '@/constants/design';
import { Timing } from '@/constants/motion';
import { digits, t } from '@/lib/i18n';

export type IconName = keyof typeof Ionicons.glyphMap;

/** One filled button per screen; everything else is quiet or plain. */
export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  loading,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  /** `board` is for sitting on a yellow background, where yellow would vanish. */
  variant?: 'primary' | 'board' | 'quiet' | 'plain';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const look = {
    primary: { bg: c.brand, fg: c.onBrand },
    board: { bg: '#16130C', fg: '#FFFFFF' },
    quiet: { bg: c.surfaceSunken, fg: c.text },
    plain: { bg: 'transparent', fg: c.text },
  }[variant];

  return (
    <Bouncy
      onPress={onPress}
      disabled={disabled || loading}
      haptic={variant === 'primary' || variant === 'board' ? 'light' : 'none'}
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      style={[styles.button, variant === 'plain' && styles.buttonPlain, { backgroundColor: look.bg }, style]}>
      {loading ? (
        <ActivityIndicator color={look.fg} size="small" />
      ) : icon ? (
        <Ionicons name={icon} size={19} color={look.fg} />
      ) : null}
      <Text style={[Type.label, { color: look.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Bouncy>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  badge,
  style,
}: {
  icon: IconName;
  /** Read aloud, since the button has no words of its own. */
  label: string;
  onPress: () => void;
  badge?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  return (
    <Bouncy
      onPress={onPress}
      accessibilityLabel={badge ? t('{label}, {n} active', { label, n: badge }) : label}
      hitSlop={4}
      style={[styles.iconButton, Shadow.float, { backgroundColor: c.surface }, style]}>
      <Ionicons name={icon} size={21} color={c.text} />
      {badge ? (
        <View style={[styles.badge, { backgroundColor: c.brand, borderColor: c.surface }]}>
          <Text style={[Type.micro, { color: c.onBrand }]}>{digits(badge)}</Text>
        </View>
      ) : null}
    </Bouncy>
  );
}

export function Chip({
  label,
  active,
  onPress,
  raised,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  /** Floats over the map, so it needs a shadow rather than an outline. */
  raised?: boolean;
}) {
  const c = useTheme();
  return (
    <Bouncy
      onPress={onPress}
      haptic="select"
      hitSlop={{ top: 6, bottom: 6 }}
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        raised ? Shadow.card : null,
        {
          backgroundColor: active ? c.board : c.surface,
          borderColor: active ? c.board : raised ? c.surface : c.border,
        },
      ]}>
      <Text style={[Type.label, { color: active ? c.onBoard : c.text }]}>{label}</Text>
    </Bouncy>
  );
}

/** Exclusive choice between a few peers. The thumb slides; the labels do not. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const c = useTheme();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.key === value));
  const segment = width / options.length;
  const x = useSharedValue(0);

  useEffect(() => {
    x.set(withTiming(index * segment, Timing.quick));
  }, [index, segment, x]);

  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View style={[styles.segmented, { backgroundColor: c.surfaceSunken }]}>
      <View style={styles.segmentedInner} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {segment > 0 ? (
          <Animated.View
            style={[styles.thumb, { width: segment, backgroundColor: c.board }, thumb]}
          />
        ) : null}
        {options.map((option) => {
          const active = option.key === value;
          return (
            <Bouncy
              key={String(option.key)}
              onPress={() => onChange(option.key)}
              haptic="select"
              accessibilityState={{ selected: active }}
              style={styles.segment}>
              <Text style={[Type.label, { color: active ? c.onBoard : c.text }]} numberOfLines={1}>
                {option.label}
              </Text>
            </Bouncy>
          );
        })}
      </View>
    </View>
  );
}

export function Stepper({
  label,
  value,
  min = 0,
  max = 20,
  onChange,
  format = digits,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  format?: (value: number) => string;
}) {
  const c = useTheme();
  const button = (icon: IconName, next: number, name: string) => (
    <Bouncy
      onPress={() => onChange(next)}
      disabled={next < min || next > max}
      haptic="select"
      hitSlop={6}
      accessibilityLabel={`${label}: ${name}`}
      style={[styles.stepButton, { borderColor: c.border, backgroundColor: c.surface }]}>
      <Ionicons name={icon} size={19} color={c.text} />
    </Bouncy>
  );

  return (
    <View style={styles.stepper}>
      <Text style={[Type.body, { color: c.text, flex: 1 }]}>{label}</Text>
      {button('remove', value - 1, t('Fewer'))}
      <Text style={[Type.price, styles.stepValue, { color: c.text }]} accessibilityLiveRegion="polite">
        {format(value)}
      </Text>
      {button('add', value + 1, t('More'))}
    </View>
  );
}

export function Field({
  label,
  hint,
  error,
  style,
  ...input
}: { label: string; hint?: string; error?: string; ref?: Ref<TextInput> } & TextInputProps) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={[Type.label, { color: c.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.textMuted}
        {...input}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[
          { fontFamily: Type.body.fontFamily, fontSize: 17 },
          styles.input,
          {
            color: c.text,
            backgroundColor: c.surface,
            borderColor: error ? c.danger : focused ? c.brandStrong : c.border,
          },
          style,
        ]}
      />
      {error ? (
        <Text style={[Type.caption, { color: c.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={[Type.caption, { color: c.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function Notice({
  icon,
  tone = 'neutral',
  children,
  action,
}: {
  icon: IconName;
  tone?: 'neutral' | 'good' | 'danger' | 'brand';
  children: ReactNode;
  action?: ReactNode;
}) {
  const c = useTheme();
  const look = {
    neutral: { bg: c.surfaceSunken, fg: c.text },
    good: { bg: c.goodSoft, fg: c.good },
    danger: { bg: c.dangerSoft, fg: c.danger },
    brand: { bg: c.brandSoft, fg: c.brandStrong },
  }[tone];

  return (
    <View style={[styles.notice, { backgroundColor: look.bg }]}>
      <Ionicons name={icon} size={19} color={look.fg} />
      <Text style={[Type.caption, { color: look.fg, flex: 1 }]}>{children}</Text>
      {action}
    </View>
  );
}

/** One bar per step. Each fills as it is reached, so progress is countable. */
export function StepProgress({ step, total }: { step: number; total: number }) {
  return (
    <View
      style={styles.progress}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('Step {step} of {total}', { step: step + 1, total })}>
      {Array.from({ length: total }, (_, index) => (
        <ProgressBar key={index} filled={index <= step} />
      ))}
    </View>
  );
}

function ProgressBar({ filled }: { filled: boolean }) {
  const c = useTheme();
  const progress = useSharedValue(filled ? 1 : 0);

  useEffect(() => {
    progress.set(withTiming(filled ? 1 : 0, Timing.base));
  }, [filled, progress]);

  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));

  return (
    <View style={[styles.progressTrack, { backgroundColor: c.border }]}>
      <Animated.View style={[styles.progressFill, { backgroundColor: c.brandStrong }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.xl,
    borderRadius: Radius.md,
  },
  buttonPlain: { minHeight: 48 },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 21,
    height: 21,
    paddingHorizontal: 4,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 15,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  segmented: { borderRadius: Radius.md, padding: 4 },
  segmentedInner: { flexDirection: 'row' },
  thumb: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: Radius.sm },
  segment: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: Space.sm, minHeight: 60 },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { minWidth: 44, textAlign: 'center' },
  field: { gap: 6 },
  input: { minHeight: 52, borderWidth: 1.5, borderRadius: Radius.md, paddingHorizontal: Space.lg },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.md,
    paddingVertical: Space.md,
    borderRadius: Radius.md,
  },
  progress: { flexDirection: 'row', gap: 5, flex: 1 },
  progressTrack: { flex: 1, height: 5, borderRadius: Radius.pill, overflow: 'hidden' },
  progressFill: { flex: 1, borderRadius: Radius.pill, transformOrigin: 'left' },
});
