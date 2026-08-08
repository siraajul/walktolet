import { StyleSheet, Text, View } from 'react-native';

import { Bouncy } from '@/components/bouncy';
import { Radius, Space, Theme, Type } from '@/constants/design';
import type { TenantPickerProps } from './tenant-picker.types';

/**
 * Brand-themed segmented control, used on every platform.
 *
 * The universal `@expo/ui` Picker renders in stock Material grey with no
 * colour props. Dropping to Jetpack Compose's `SegmentedButton` did theme
 * correctly, but its labels never rendered — not as a bare `Text` child and
 * not in the documented `Label` slot — leaving three blank segments. A control
 * you cannot read is worse than one that is off-brand, so this is a plain RN
 * implementation: correct on both platforms, fully themed, and no per-platform
 * files to maintain.
 */
export function TenantPicker({ value, onChange, options, scheme }: TenantPickerProps) {
  const c = Theme[scheme];

  return (
    <View style={[styles.row, { borderColor: c.border }]}>
      {options.map((option) => {
        const active = option.key === value;

        return (
          <Bouncy
            key={option.key}
            onPress={() => onChange(option.key)}
            style={[styles.segment, { backgroundColor: active ? c.brand : c.surface }]}>
            <Text style={[Type.label, { color: active ? c.onBrand : c.text }]}>{option.short}</Text>
          </Bouncy>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  segment: { flex: 1, alignItems: 'center', paddingVertical: Space.md },
});
