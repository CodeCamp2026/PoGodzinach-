import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { getFacilities } from '@/api/facilities';
import type { Facility, FacilityType } from '@/api/types';
import { colors, EmptyState, ErrorMessage, errorMessage, FacilityIcon, fontSize, Loading, spacing } from '@/components/ui';
import { FacilityCard } from '@/features/facilities/FacilityCard';
import { TypeFilterChips } from '@/features/facilities/TypeFilterChips';
import { facilitiesCount } from '@/features/facilities/typeLabels';

export default function ListScreen() {
  const [type, setType] = useState<FacilityType | null>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (filter: FacilityType | null, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setFacilities(await getFacilities({ type: filter ?? undefined }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(type);
  }, [load, type]);

  return (
    <View style={styles.container}>
      <View style={styles.chips}>
        <TypeFilterChips value={type} onChange={setType} />
      </View>

      {loading ? (
        <Loading text="Ładowanie obiektów…" />
      ) : error ? (
        <View style={styles.padded}>
          <ErrorMessage message={error} onRetry={() => load(type)} />
        </View>
      ) : (
        <FlatList
          data={facilities}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <FacilityCard facility={item} onPress={() => router.push(`/facility/${item.id}`)} />}
          ListHeaderComponent={
            facilities.length > 0 ? <Text style={styles.count}>{facilitiesCount(facilities.length)} w Lublinie</Text> : undefined
          }
          contentContainerStyle={facilities.length === 0 ? styles.emptyList : styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(type, true)} tintColor={colors.green} colors={[colors.green]} />}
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
