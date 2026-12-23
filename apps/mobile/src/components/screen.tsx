import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui/kit';
import { Space, Type, useTheme } from '@/constants/design';
import { t } from '@/lib/i18n';

/** A pushed page: back button, title, scrolling content, and a fixed foot. */
export function Screen({
  title,
  body,
  onBack,
  footer,
  children,
}: {
  title: string;
  body?: string;
  onBack?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.header, { paddingTop: insets.top + Space.sm }]}>
        <IconButton icon="arrow-back" label={t('Back')} onPress={onBack ?? (() => router.back())} />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingBottom: footer ? Space.xl : insets.bottom + Space.xxl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={{ gap: 4 }}>
          <Text style={[Type.display, { color: c.text }]} accessibilityRole="header">
            {title}
          </Text>
          {body ? <Text style={[Type.body, { color: c.textMuted }]}>{body}</Text> : null}
        </View>
        {children}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + Space.md }]}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', paddingHorizontal: Space.lg, paddingBottom: Space.xs },
  content: { padding: Space.xl, paddingTop: Space.lg, gap: Space.xl },
  footer: { paddingHorizontal: Space.xl, paddingTop: Space.sm, gap: Space.xs },
});
