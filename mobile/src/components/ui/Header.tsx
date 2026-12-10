import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useAuth } from '@/auth/AuthProvider';

import { colors, fontSize, layout, radius, spacing } from './theme';

type Props = {
  title: string;
  /** Tytuł w stylu nazwy aplikacji (22 extrabold, szary) — ekran mapy. */
  brand?: boolean;
  /** Wariant podrzędny: strzałka wstecz + tytuł 17 semibold, bez kółka konta. */
  onBack?: () => void;
  /** Kółko konta po prawej; domyślnie widoczne, gdy nie ma onBack i right. */
  showAccount?: boolean;
  /** Własny element po prawej (np. przycisk „Wyloguj” operatora) zamiast kółka konta. */
  right?: ReactNode;
};

/** Nagłówek 60 px z paskiem 3 px (pół czerwony, pół zielony). Sam dodaje górny odstęp bezpiecznego obszaru. */
export function Header({ title, brand = false, onBack, showAccount, right }: Props) {
  const insets = useSafeAreaInsets();
  const withAccount = showAccount ?? (!onBack && !right);

  return (
    <View style={[styles.wrap, { paddingTop: insets.top }]}>
      <View style={[styles.bar, onBack ? styles.barBack : styles.barMain]}>
        {onBack && (
          <Pressable accessibilityRole="button" accessibilityLabel="Wróć" onPress={onBack} style={styles.back}>
            <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M15 5l-7 7 7 7" />
            </Svg>
          </Pressable>
        )}
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[styles.title, onBack ? styles.titleSub : brand ? styles.titleBrand : styles.titleMain]}
        >
          {title}
        </Text>
        {right}
        {withAccount && <AccountButton />}
      </View>
      <AccentBar />
    </View>
  );
}

function AccountButton() {
  const { user } = useAuth();
  const initial = (user?.firstName?.trim() || user?.email || '?').charAt(0).toUpperCase();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Konto"
      onPress={() => router.push('/account')}
      style={({ pressed }) => [styles.account, pressed && styles.pressed]}
    >
      <Text style={styles.initial}>{initial}</Text>
    </Pressable>
  );
}

/** Pasek 3 px: lewa połowa czerwona, prawa zielona. */
export function AccentBar() {
  return (
    <View style={styles.accent} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.accentRed} />
      <View style={styles.accentGreen} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.bg },
  bar: {
    height: layout.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  barMain: { paddingHorizontal: spacing.md },
  barBack: { paddingHorizontal: spacing.sm },
  back: { width: layout.touchSize, height: layout.touchSize, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: colors.text },
  titleMain: { fontSize: fontSize.title, fontWeight: '700', letterSpacing: -0.4 },
  titleBrand: { fontSize: fontSize.title, fontWeight: '800', letterSpacing: -0.4, color: colors.textMuted },
  titleSub: { fontSize: fontSize.subtitle, fontWeight: '600' },
  account: {
    width: layout.accountSize,
    height: layout.accountSize,
    borderRadius: radius.round,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  initial: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  accent: { height: layout.accentBarHeight, flexDirection: 'row' },
  accentRed: { flex: 1, backgroundColor: colors.red },
  accentGreen: { flex: 1, backgroundColor: colors.green },
});
