import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';

import { getMyReservations } from '@/api/reservations';
import type { Reservation } from '@/api/types';
import {
  Badge,
  Button,
  EmptyState,
  ErrorMessage,
  Loading,
  colors,
  errorMessage,
  fontSize,
  layout,
  radius,
  spacing,
} from '@/components/ui';
import { formatRange, TYPE_LABELS } from '@/features/reservations/format';
import { QrIcon } from '@/features/reservations/QrIcon';

type Section = { key: 'upcoming' | 'past'; title: string; data: Reservation[] };

function isUpcoming(r: Reservation, now: Date): boolean {
  return r.status === 'CONFIRMED' && new Date(r.endsAt) > now;
}

function splitReservations(reservations: Reservation[]): Section[] {
  const now = new Date();
  const upcoming = reservations
    .filter((r) => isUpcoming(r, now))
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const past = reservations
    .filter((r) => !isUpcoming(r, now))
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());
  const sections: Section[] = [
    { key: 'upcoming', title: 'NADCHODZĄCE', data: upcoming },
    { key: 'past', title: 'ZAKOŃCZONE I ANULOWANE', data: past },
  ];
  return sections.filter((section) => section.data.length > 0);
}

/** Status przeszłej rezerwacji: potwierdzona, która minęła = „Zakończona”. */
function pastStatus(r: Reservation): string {
  if (r.status === 'CANCELLED') return 'Anulowana';
  if (r.status === 'EXPIRED') return 'Wygasła';
  return 'Zakończona';
}

function details(r: Reservation): string {
  return r.type === 'GROUP' ? `${TYPE_LABELS[r.type]} · ${r.participantsCount} os.` : TYPE_LABELS[r.type];
}

function UpcomingCard({ reservation, highlighted }: { reservation: Reservation; highlighted: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/reservations/${reservation.id}`)}
      style={({ pressed }) => [styles.card, highlighted && styles.cardHighlighted, pressed && styles.pressed]}
    >
      <View style={styles.titleRow}>
        <Text style={styles.name} numberOfLines={1}>
          {reservation.facilityName ?? 'Obiekt sportowy'}
        </Text>
        <Badge label="Potwierdzona" />
      </View>
      <Text style={styles.when}>{formatRange(reservation.startsAt, reservation.endsAt)}</Text>
      <Text style={styles.meta}>{details(reservation)}</Text>
      {highlighted && (
        <Button
          title="Pokaż kod wejścia"
          icon={<QrIcon />}
          onPress={() => router.push(`/reservations/${reservation.id}/qr`)}
          style={styles.codeButton}
        />
      )}
    </Pressable>
  );
}

function PastCard({ reservation }: { reservation: Reservation }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/reservations/${reservation.id}`)}
      style={({ pressed }) => [styles.pastCard, pressed && styles.pressed]}
    >
      <View style={styles.titleRow}>
        <Text style={styles.pastName} numberOfLines={1}>
          {reservation.facilityName ?? 'Obiekt sportowy'}
        </Text>
        <Badge label={pastStatus(reservation)} tone="gray" />
      </View>
      <Text style={styles.pastWhen}>{formatRange(reservation.startsAt, reservation.endsAt)}</Text>
    </Pressable>
  );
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
      stickySectionHeadersEnabled={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      ListHeaderComponent={error ? <ErrorMessage message={error} onRetry={load} /> : undefined}
      ListEmptyComponent={
        <EmptyState
          title="Nie masz jeszcze rezerwacji"
          description="Znajdź obiekt na mapie lub liście i zarezerwuj termin."
        />
      }
      renderSectionHeader={({ section }) => (
        <Text style={[styles.sectionTitle, section.key === 'past' && styles.sectionSpaced]}>{section.title}</Text>
      )}
      renderItem={({ item, index, section }) =>
        section.key === 'upcoming' ? (
          <UpcomingCard reservation={item} highlighted={index === 0} />
        ) : (
          <PastCard reservation={item} />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.sm + spacing.xs },
  emptyContainer: { flexGrow: 1, padding: spacing.md },
  padded: { flex: 1, padding: spacing.md, backgroundColor: colors.bg },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.5 },
  sectionSpaced: { marginTop: spacing.sm },
  card: {
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs + spacing.xs / 2,
  },
  cardHighlighted: { borderColor: colors.green, gap: spacing.sm + spacing.xs / 2 },
  pastCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm + spacing.xs + spacing.xs / 2,
    paddingHorizontal: spacing.md,
    gap: spacing.xs + spacing.xs / 2,
  },
  pressed: { opacity: 0.7 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, fontSize: fontSize.subtitle, fontWeight: '700', color: colors.text },
  when: { fontSize: fontSize.body, color: colors.text },
  meta: { fontSize: fontSize.sm, color: colors.textMuted },
  codeButton: { minHeight: layout.touchSize },
  pastName: { flexShrink: 1, fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  pastWhen: { fontSize: fontSize.chip, color: colors.textMuted },
});
