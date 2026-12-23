import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TOPIC } from '@/components/building-reports';
import { OnlyHere } from '@/components/only-here';
import { Button, Chip } from '@/components/ui/kit';
import { Space, Type, useTheme } from '@/constants/design';
import { type BuildingReport, reportsFor, type Score, TOPICS } from '@/lib/buildings';
import { useCommunity } from '@/lib/community';
import { t } from '@/lib/i18n';

const SCORES: Score[] = [2, 1, 0];

/** Five questions, one tap each, any of them skippable. No names, no text. */
export default function ReportScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { reports, addReport } = useCommunity();
  const params = useLocalSearchParams<{ lat: string; lng: string }>();
  const at = { lat: Number(params.lat), lng: Number(params.lng) };
  const [answers, setAnswers] = useState<BuildingReport['answers']>(
    () => reportsFor(reports, at)[0]?.answers ?? {}
  );
  const answered = Object.values(answers).filter((score) => score !== undefined).length;

  return (
    // Not collapsable, for the same reason as the filter sheet.
    <View collapsable={false} style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 4 }}>
          <Text style={[Type.display, { color: c.text }]} accessibilityRole="header">
            {t('What’s it like to live here?')}
          </Text>
          <Text style={[Type.body, { color: c.textMuted }]}>
            {t('Only if you’ve lived in this building. Skip what you don’t know.')}
          </Text>
        </View>
        {TOPICS.map((topic) => (
          <View key={topic} style={{ gap: Space.sm }}>
            <Text style={[Type.title, { color: c.text }]}>{t(TOPIC[topic].label)}</Text>
            <View style={styles.chips}>
              {SCORES.map((score) => (
                <Chip
                  key={score}
                  label={t(TOPIC[topic].answers[score])}
                  active={answers[topic] === score}
                  onPress={() =>
                    setAnswers((prev) => ({ ...prev, [topic]: prev[topic] === score ? undefined : score }))
                  }
                />
              ))}
            </View>
          </View>
        ))}
        <OnlyHere />
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: c.border, paddingBottom: insets.bottom + Space.md }]}>
        <Button
          label={t('Save the report')}
          disabled={!answered}
          onPress={() => {
            addReport({ ...at, answers });
            router.back();
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Space.xl, paddingTop: Space.xxl, gap: Space.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm },
  footer: { paddingHorizontal: Space.xl, paddingTop: Space.md, borderTopWidth: 1 },
});
