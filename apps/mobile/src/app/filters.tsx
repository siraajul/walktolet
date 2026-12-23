import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouncy } from '@/components/bouncy';
import { BudgetSlider } from '@/components/budget-slider';
import { Button, Segmented } from '@/components/ui/kit';
import { Space, Type, useTheme } from '@/constants/design';
import { WITHIN_KM } from '@/lib/anchor';
import { useCommunity } from '@/lib/community';
import { countActiveFilters, formatBudget, matchesFilters, NO_FILTERS } from '@/lib/filters';
import { plural, t } from '@/lib/i18n';
import { placeName } from '@/lib/places';
import { useStore } from '@/lib/store';

/**
 * Every filter, applied as it is touched. The button only closes the sheet;
 * its label is the live answer, so nobody applies a set that finds nothing.
 */
export default function FiltersScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { filters, setFilters, availableListings, matchingListings } = useStore();
  const { anchor } = useCommunity();
  const count = matchingListings.length;

  return (
    // Not collapsable: flattened, the native sheet finds the list among its
    // siblings, stretches it to the full sheet, and iOS draws it blank.
    <View collapsable={false} style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[Type.display, { color: c.text }]} accessibilityRole="header">
          {t('Filters')}
        </Text>

        <View>
          <View style={styles.between}>
            <Text style={[Type.title, { color: c.text }]}>{t('Highest rent')}</Text>
            <Text style={[Type.price, { color: c.text }]}>{formatBudget(filters.maxRent)}</Text>
          </View>
          <BudgetSlider
            value={filters.maxRent}
            onChange={(maxRent) => setFilters({ maxRent })}
            listings={availableListings.filter((listing) =>
              matchesFilters(listing, { ...filters, maxRent: null }, anchor)
            )}
          />
        </View>

        <View style={{ gap: Space.md }}>
          <Text style={[Type.title, { color: c.text }]}>{t('Who’s moving in')}</Text>
          <Segmented
            value={filters.tenantType}
            onChange={(tenantType) => setFilters({ tenantType })}
            options={[
              { key: 'any', label: t('Anyone') },
              { key: 'family', label: t('Family') },
              { key: 'bachelor', label: t('Bachelor') },
            ]}
          />
        </View>

        <View style={{ gap: Space.md }}>
          <Text style={[Type.title, { color: c.text }]}>{t('Bedrooms')}</Text>
          <Segmented
            value={filters.minBeds}
            onChange={(minBeds) => setFilters({ minBeds })}
            options={[
              { key: 0, label: t('Any') },
              { key: 1, label: t('{n}+', { n: 1 }) },
              { key: 2, label: t('{n}+', { n: 2 }) },
              { key: 3, label: t('{n}+', { n: 3 }) },
              { key: 4, label: t('{n}+', { n: 4 }) },
            ]}
          />
        </View>

        <View style={{ gap: Space.md }}>
          <View style={styles.between}>
            <Text style={[Type.title, { color: c.text, flexShrink: 1 }]} numberOfLines={1}>
              {anchor
                ? t('How far from {place}', { place: placeName(anchor.label) })
                : t('Near my work or university')}
            </Text>
            {anchor ? (
              // Replaces the sheet: a screen pushed from a sheet opens underneath it.
              <Bouncy onPress={() => router.replace('/anchor')} hitSlop={12}>
                <Text style={[Type.label, { color: c.text, textDecorationLine: 'underline' }]}>{t('Change')}</Text>
              </Bouncy>
            ) : null}
          </View>
          {anchor ? (
            <Segmented
              value={filters.withinKm ?? 0}
              onChange={(km) => setFilters({ withinKm: km || null })}
              options={WITHIN_KM.map((km) => ({
                key: km ?? 0,
                label: km ? t('{n} km', { n: km }) : t('Any'),
              }))}
            />
          ) : (
            <Button
              label={t('Set the place')}
              icon="location"
              variant="quiet"
              onPress={() => router.replace('/anchor')}
            />
          )}
        </View>

        <View>
          <Toggle
            label={t('One month advance or less')}
            body={t('The legal limit. Many owners ask for more.')}
            value={filters.lowAdvance}
            onChange={(lowAdvance) => setFilters({ lowAdvance })}
          />
          <Toggle
            label={t('Direct from the owner')}
            body={t('No broker, so no commission.')}
            value={filters.ownerOnly}
            onChange={(ownerOnly) => setFilters({ ownerOnly })}
          />
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: c.border, paddingBottom: insets.bottom + Space.md }]}>
        <Button
          label={t('Clear')}
          variant="plain"
          disabled={!countActiveFilters(filters)}
          onPress={() => setFilters(NO_FILTERS)}
        />
        <Button
          label={count ? plural(count, 'Show {n} flat', 'Show {n} flats') : t('No flats match')}
          onPress={() => router.back()}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

function Toggle({
  label,
  body,
  value,
  onChange,
}: {
  label: string;
  body: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  const c = useTheme();
  return (
    <View style={[styles.toggle, { borderTopColor: c.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={[Type.label, { color: c.text }]}>{label}</Text>
        <Text style={[Type.caption, { color: c.textMuted }]}>{body}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: c.brand, false: c.border }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Space.xl, paddingTop: Space.xxl, gap: 28 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingVertical: Space.md,
    borderTopWidth: 1,
  },
  footer: {
    flexDirection: 'row',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    borderTopWidth: 1,
  },
});
