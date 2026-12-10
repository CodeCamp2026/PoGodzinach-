import { ScrollView, StyleSheet } from 'react-native';

import type { FacilityType } from '@/api/types';
import { Chip, FacilityIcon, spacing } from '@/components/ui';

import { FACILITY_TYPE_FILTER_LABELS, FACILITY_TYPES } from './typeLabels';

type Props = {
  value: FacilityType | null;
  onChange: (type: FacilityType | null) => void;
};

/** Poziomy pasek chipów: „Wszystkie” + typy obiektów z ikonami. */
export function TypeFilterChips({ value, onChange }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      <Chip label="Wszystkie" selected={value === null} onPress={() => onChange(null)} />
      {FACILITY_TYPES.map((type) => (
        <Chip
          key={type}
          label={FACILITY_TYPE_FILTER_LABELS[type]}
          selected={value === type}
          onPress={() => onChange(type)}
          icon={<FacilityIcon type={type} size={20} />}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingHorizontal: spacing.md },
});
