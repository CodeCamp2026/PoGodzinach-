import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Facility } from '@/api/types';
import { colors, FacilityIcon, fontSize, radius, spacing } from '@/components/ui';

import { facilityTypeLabel } from './typeLabels';

type Props = {
  facility: Facility;
  onPress: () => void;
};

/** „Typ · szkoła” (jak w projekcie); bez nazwy szkoły — „Typ · adres”. */
export function facilityPlace(facility: Facility): string {
  const type = facilityTypeLabel(facility.type);
  const place = facility.schoolName || facility.address;
  return place ? `${type} · ${place}` : type;
}

/** Karta na liście: kafelek ikony, nazwa, „typ · adres”. */
export function FacilityCard({ facility, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${facility.name}, ${facilityPlace(facility)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <FacilityIcon type={facility.type} tile />
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>
          {facility.name}
        </Text>
        <Text style={styles.place} numberOfLines={1}>
          {facilityPlace(facility)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  pressed: { opacity: 0.7 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  place: { fontSize: fontSize.sm, color: colors.textMuted },
});
