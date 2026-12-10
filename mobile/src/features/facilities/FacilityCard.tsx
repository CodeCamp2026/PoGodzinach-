import { Pressable, StyleSheet, Text } from 'react-native';

import type { Facility } from '@/api/types';
import { colors, fontSize, radius, spacing } from '@/components/ui';

import { FACILITY_TYPE_LABELS } from './typeLabels';

type Props = {
  facility: Facility;
  onPress: () => void;
};

export function FacilityCard({ facility, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Text style={styles.name}>{facility.name}</Text>
      <Text style={styles.type}>{FACILITY_TYPE_LABELS[facility.type]}</Text>
      {facility.address && <Text style={styles.address}>{facility.address}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  pressed: { opacity: 0.7 },
  name: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  type: { fontSize: fontSize.sm, fontWeight: '600', color: colors.primary },
  address: { fontSize: fontSize.sm, color: colors.textMuted },
});
