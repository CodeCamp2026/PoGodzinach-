import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from './theme';

type Props = {
  label: string;
  /** green: greenSoft + greenInk (np. „0,00 zł”, „Potwierdzona”); gray: zakończone/anulowane. */
  tone?: 'green' | 'gray';
  icon?: ReactNode;
};

export function Badge({ label, tone = 'green', icon }: Props) {
  const gray = tone === 'gray';
  return (
    <View style={[styles.base, gray ? styles.grayBg : styles.greenBg]}>
      {icon}
      <Text style={[styles.text, gray ? styles.grayText : styles.greenText]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: 10,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  greenBg: { backgroundColor: colors.greenSoft },
  grayBg: { backgroundColor: colors.grayBadge },
  text: { fontSize: fontSize.sm, fontWeight: '700' },
  greenText: { color: colors.greenInk },
  grayText: { color: colors.grayBadgeText },
});
