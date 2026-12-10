import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';

import { getMyReservations } from '@/api/reservations';
import type { Reservation } from '@/api/types';
import { EmptyState, ErrorMessage, Loading, colors, errorMessage, fontSize, radius, spacing } from '@/components/ui';
import { formatRange, STATUS_LABELS, TYPE_LABELS } from '@/features/reservations/format';

function splitReservations(reservations: Reservation[]) {
  const now = new Date();
  const isUpcoming = (r: Reservation) => r.status === 'CONFIRMED' && new Date(r.endsAt) > now;
  const upcoming = reservations
    .filter(isUpcoming)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const past = reservations
    .filter((r) => !isUpcoming(r))
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());
  return [
    { title: 'Nadchodzące', data: upcoming },
    { title: 'Zakończone i anulowane', data: past },
  ].filter((section) => section.data.length > 0);
}

export default function MyReservationsScreen() {
  const [reservations, setReservations] = useState<Reservation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setReservations(await getMyReservations());
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  // Odświeżenie przy każdym powrocie na zakładkę (np. po rezerwacji lub anulowaniu).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (reservations === null && error) {
    return (
      <View style={styles.padded}>
        <ErrorMessage message={error} onRetry={load} />
      </View>
    );
  }
  if (reservations === null) return <Loading />;

  return (
    <SectionList
      style={styles.list}
      contentContainerStyle={reservations.length === 0 ? styles.emptyContainer : styles.content}
      sections={splitReservations(reservations)}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      ListHeaderComponent={error ? <ErrorMessage message={error} onRetry={load} /> : undefined}
      ListEmptyComponent={
        <EmptyState
          title="Nie masz jeszcze rezerwacji"
          description="Znajdź obiekt na mapie lub liście i zarezerwuj termin."
        />
      }
      renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/reservations/${item.id}`)}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        >
          <Text style={styles.name}>{item.facilityName ?? 'Obiekt sportowy'}</Text>
          <Text style={styles.text}>{formatRange(item.startsAt, item.endsAt)}</Text>
          <View style={styles.row}>
            <Text style={styles.meta}>
              {TYPE_LABELS[item.type]}
              {item.type === 'GROUP' ? ` · ${item.participantsCount} os.` : ''}
            </Text>
            <Text style={[styles.status, item.status === 'CONFIRMED' ? styles.confirmed : styles.inactive]}>
              {STATUS_LABELS[item.status]}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.sm },
  emptyContainer: { flexGrow: 1, padding: spacing.md },
  padded: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textMuted,
    marginTop: spacing.sm,
    backgroundColor: colors.background,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  pressed: { opacity: 0.7 },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  text: { fontSize: fontSize.md, color: colors.text },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  meta: { fontSize: fontSize.sm, color: colors.textMuted },
  status: { fontSize: fontSize.sm, fontWeight: '600' },
  confirmed: { color: colors.success },
  inactive: { color: colors.textMuted },
});
