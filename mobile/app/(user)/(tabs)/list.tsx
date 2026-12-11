import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { FacilityType } from '@/api/types';
import { colors, EmptyState, ErrorMessage, FacilityIcon, fontSize, Loading, spacing } from '@/components/ui';
import { FacilityCard } from '@/features/facilities/FacilityCard';
import { openOnce } from '@/features/facilities/openOnce';
import { TypeFilterChips } from '@/features/facilities/TypeFilterChips';
import { facilitiesCount } from '@/features/facilities/typeLabels';
import { useFacilities } from '@/features/facilities/useFacilities';

export default function ListScreen() {
  const [type, setType] = useState<FacilityType | null>(null);
  const { facilities, loading, refreshing, error, retry, refresh } = useFacilities(type);

  return (
    <View style={styles.container}>
      <View style={styles.chips}>
        <TypeFilterChips value={type} onChange={setType} />
      </View>

      {loading ? (
        <Loading text="Ładowanie obiektów…" />
      ) : error ? (
        <View style={styles.padded}>
          <ErrorMessage message={error} onRetry={retry} />
        </View>
      ) : (
        <FlatList
          data={facilities}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <FacilityCard facility={item} onPress={() => openOnce(`/facility/${item.id}`)} />}
          ListHeaderComponent={
            facilities.length > 0 ? <Text style={styles.count}>{facilitiesCount(facilities.length)} w Lublinie</Text> : undefined
          }
          contentContainerStyle={facilities.length === 0 ? styles.emptyList : styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.green} colors={[colors.green]} />}
          ListEmptyComponent={
            <EmptyState
              icon={<FacilityIcon type={type} size={40} />}
              title={type ? 'Brak obiektów tego typu' : 'Brak obiektów'}
              description="Przeciągnij w dół, aby odświeżyć."
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  chips: { paddingVertical: 12 },
  padded: { padding: spacing.md },
  count: { fontSize: fontSize.sm, color: colors.textMuted, marginBottom: -2 },
  list: { gap: 10, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  emptyList: { flexGrow: 1 },
});
