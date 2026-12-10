import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getFacilities } from '@/api/facilities';
import type { Facility, FacilityType } from '@/api/types';
import { colors, EmptyState, ErrorMessage, errorMessage, fontSize, Loading, radius, Screen, spacing } from '@/components/ui';
import { FacilityCard } from '@/features/facilities/FacilityCard';
import { FACILITY_TYPE_LABELS, FACILITY_TYPES } from '@/features/facilities/typeLabels';

type Filter = FacilityType | null;

const FILTERS: { value: Filter; label: string }[] = [
  { value: null, label: 'Wszystkie' },
  ...FACILITY_TYPES.map((type) => ({ value: type, label: FACILITY_TYPE_LABELS[type] })),
];

export default function ListScreen() {
  const [type, setType] = useState<Filter>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (filter: Filter, isRefresh = false) => {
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
    <Screen>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map((filter) => {
            const active = filter.value === type;
            return (
              <Pressable
                key={filter.label}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setType(filter.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{filter.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <Loading text="Ładowanie obiektów…" />
      ) : error ? (
        <ErrorMessage message={error} onRetry={() => load(type)} />
      ) : (
        <FlatList
          data={facilities}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <FacilityCard facility={item} onPress={() => router.push(`/facility/${item.id}`)} />}
          contentContainerStyle={facilities.length === 0 ? styles.emptyList : styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(type, true)} />}
          ListEmptyComponent={
            <EmptyState
              title={type ? 'Brak obiektów tego typu' : 'Brak obiektów'}
              description="Przeciągnij w dół, aby odświeżyć."
            />
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.primary },
  chipTextActive: { color: colors.primaryText },
  list: { gap: spacing.sm, paddingBottom: spacing.md },
  emptyList: { flexGrow: 1 },
});
