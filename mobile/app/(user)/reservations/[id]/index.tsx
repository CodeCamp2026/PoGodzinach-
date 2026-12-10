import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { cancelReservation, getReservation } from '@/api/reservations';
import type { Reservation } from '@/api/types';
import { Button, ErrorMessage, Loading, Screen, colors, errorMessage, fontSize, radius, spacing } from '@/components/ui';
import { formatDate, formatPrice, formatTime, STATUS_LABELS, TYPE_LABELS } from '@/features/reservations/format';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export default function ReservationDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setReservation(await getReservation(id));
    } catch (e) {
      setLoadError(errorMessage(e));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleCancel() {
    setCancelling(true);
    setCancelError(null);
    try {
      await cancelReservation(id);
      setConfirming(false);
      await load();
    } catch (e) {
      setCancelError(errorMessage(e));
    } finally {
      setCancelling(false);
    }
  }

  const title = <Stack.Screen options={{ title: 'Rezerwacja' }} />;

  if (!reservation) {
    return (
      <Screen>
        {title}
        {loadError ? <ErrorMessage message={loadError} onRetry={load} /> : <Loading />}
      </Screen>
    );
  }

  const now = new Date();
  const active = reservation.status === 'CONFIRMED';
  const canShowCode = active && new Date(reservation.endsAt) > now;
  const canCancel = active && new Date(reservation.startsAt) > now;

  return (
    <Screen scroll>
      {title}
      <Text style={styles.name}>{reservation.facilityName ?? 'Obiekt sportowy'}</Text>
      <View style={styles.card}>
        <Row label="Data" value={formatDate(reservation.startsAt)} />
        <Row label="Godziny" value={`${formatTime(reservation.startsAt)}–${formatTime(reservation.endsAt)}`} />
        <Row label="Typ" value={TYPE_LABELS[reservation.type]} />
        {reservation.type !== 'INDIVIDUAL' && <Row label="Uczestnicy" value={String(reservation.participantsCount)} />}
        <Row label="Cena" value={formatPrice(reservation.price)} />
        <Row label="Status" value={STATUS_LABELS[reservation.status]} />
      </View>

      {loadError && <ErrorMessage message={loadError} onRetry={load} />}

      {canShowCode && <Button title="Wejście / wyjście" onPress={() => router.push(`/reservations/${id}/qr`)} />}

      {canCancel && !confirming && (
        <Button title="Anuluj rezerwację" variant="danger" onPress={() => setConfirming(true)} />
      )}
      {canCancel && confirming && (
        <View style={styles.confirm}>
          <Text style={styles.confirmText}>Czy na pewno anulować tę rezerwację? Tej operacji nie można cofnąć.</Text>
          <Button title="Tak, anuluj" variant="danger" onPress={handleCancel} loading={cancelling} />
          <Button title="Nie, zostaw" variant="secondary" onPress={() => setConfirming(false)} disabled={cancelling} />
        </View>
      )}
      {cancelError && <ErrorMessage message={cancelError} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  label: { fontSize: fontSize.md, color: colors.textMuted },
  value: { fontSize: fontSize.md, fontWeight: '600', color: colors.text, flexShrink: 1, textAlign: 'right' },
  confirm: {
    backgroundColor: colors.dangerBackground,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  confirmText: { fontSize: fontSize.md, color: colors.text },
});
