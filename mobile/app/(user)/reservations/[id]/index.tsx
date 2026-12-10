import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { cancelReservation, getReservation } from '@/api/reservations';
import type { Reservation } from '@/api/types';
import {
  Badge,
  Button,
  ErrorMessage,
  Loading,
  Screen,
  colors,
  errorMessage,
  fontSize,
  radius,
  spacing,
} from '@/components/ui';
import { formatDate, formatPrice, formatTime, STATUS_LABELS, TYPE_LABELS } from '@/features/reservations/format';
import { QrIcon } from '@/features/reservations/QrIcon';

function Row({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, accent && styles.valueAccent]}>{value}</Text>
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
  const ended = new Date(reservation.endsAt) <= now;
  const canShowCode = active && !ended;
  const canCancel = active && new Date(reservation.startsAt) > now;
  const statusLabel = active && ended ? 'Zakończona' : STATUS_LABELS[reservation.status];

  return (
    <Screen scroll contentStyle={styles.content}>
      {title}
      <View style={styles.titleBlock}>
        <Text style={styles.name}>{reservation.facilityName ?? 'Obiekt sportowy'}</Text>
        <Badge label={statusLabel} tone={canShowCode ? 'green' : 'gray'} />
      </View>

      <View style={styles.card}>
        <Row label="Data" value={formatDate(reservation.startsAt)} />
        <Row label="Godziny" value={`${formatTime(reservation.startsAt)}–${formatTime(reservation.endsAt)}`} />
        <Row label="Typ" value={TYPE_LABELS[reservation.type]} />
        {reservation.type !== 'INDIVIDUAL' && <Row label="Uczestnicy" value={String(reservation.participantsCount)} />}
        <Row label="Cena" value={formatPrice(reservation.price)} accent />
      </View>

      {loadError && <ErrorMessage message={loadError} onRetry={load} />}

      <View style={styles.actions}>
        {canShowCode && (
          <Button title="Pokaż kod wejścia" icon={<QrIcon />} onPress={() => router.push(`/reservations/${id}/qr`)} />
        )}
        {canCancel && !confirming && (
          <Button title="Anuluj rezerwację" variant="danger" onPress={() => setConfirming(true)} />
        )}
        {canCancel && confirming && (
          <View style={styles.confirm}>
            <View style={styles.confirmAccent} />
            <View style={styles.confirmBody}>
              <Text style={styles.confirmText}>Czy na pewno anulować tę rezerwację? Tej operacji nie można cofnąć.</Text>
              <Button title="Tak, anuluj" variant="danger" onPress={handleCancel} loading={cancelling} />
              <Button title="Nie, zostaw" variant="secondary" onPress={() => setConfirming(false)} disabled={cancelling} />
            </View>
          </View>
        )}
        {cancelError && <ErrorMessage message={cancelError} />}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1 },
  titleBlock: { gap: spacing.sm },
  name: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  card: {
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm + spacing.xs,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  label: { fontSize: fontSize.body, color: colors.textMuted },
  value: { flexShrink: 1, textAlign: 'right', fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  valueAccent: { fontWeight: '700', color: colors.greenInk },
  actions: { marginTop: 'auto', gap: spacing.sm },
  confirm: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  confirmAccent: { width: spacing.xs, borderRadius: spacing.xs / 2, backgroundColor: colors.red },
  confirmBody: { flex: 1, gap: spacing.sm },
  confirmText: { fontSize: fontSize.body, color: colors.text },
});
