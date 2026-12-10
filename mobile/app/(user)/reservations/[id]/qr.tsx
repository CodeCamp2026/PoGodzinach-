import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { getReservation, issueAccessToken } from '@/api/reservations';
import type { AccessTokenResponse, Reservation } from '@/api/types';
import { Badge, Button, ErrorMessage, Loading, Screen, colors, errorMessage, fontSize, radius, spacing } from '@/components/ui';
import { formatRange, formatTime } from '@/features/reservations/format';

const QR_SIZE = 260; // wg mobile/design/README.md (KodQR)

export default function AccessQrScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reservation, setReservation] = useState<Reservation | null>(null);
  // Credential tylko w stanie ekranu — nie zapisujemy go na stałe. Każde wejście wydaje nowy.
  const [token, setToken] = useState<AccessTokenResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setToken(null);
    try {
      const [details, issued] = await Promise.all([getReservation(id), issueAccessToken(id)]);
      setReservation(details);
      setToken(issued);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => setToken(null);
    }, [load]),
  );

  const credential = token?.credential ?? null;

  return (
    <Screen scroll contentStyle={styles.content}>
      <Stack.Screen options={{ title: 'Kod wejścia' }} />
      {loading ? (
        <Loading text="Generowanie kodu…" />
      ) : error || !token || !credential || !reservation ? (
        <ErrorMessage message={error ?? 'Nie udało się wygenerować kodu.'} onRetry={load} />
      ) : (
        <>
          <View style={styles.heading}>
            <Text style={styles.name}>{reservation.facilityName ?? 'Obiekt sportowy'}</Text>
            <Text style={styles.time}>{formatRange(reservation.startsAt, reservation.endsAt)}</Text>
          </View>
          <View style={styles.qrBox} accessible accessibilityRole="image" accessibilityLabel="Kod QR wejścia">
            <QRCode value={credential} size={QR_SIZE} color={colors.text} backgroundColor={colors.bg} />
          </View>
          <Text style={styles.info}>Pokaż ten kod operatorowi przy wejściu i wyjściu</Text>
          <View>
            <Badge label={`Kod ważny do ${formatTime(token.validUntil)}`} />
          </View>
        </>
      )}
      <Button title="Odśwież kod" variant="secondary" onPress={load} disabled={loading} style={styles.refresh} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: 'center',
    gap: spacing.md + spacing.xs,
    paddingTop: spacing.lg + spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  heading: { gap: spacing.xs, alignItems: 'center' },
  name: { fontSize: fontSize.title, fontWeight: '700', color: colors.text, textAlign: 'center' },
  time: { fontSize: fontSize.body, color: colors.textMuted, textAlign: 'center' },
  qrBox: {
    padding: spacing.md + spacing.xs,
    backgroundColor: colors.bg,
    borderRadius: radius.tile,
    borderWidth: 2,
    borderColor: colors.green,
  },
  info: { fontSize: fontSize.md, fontWeight: '600', color: colors.text, textAlign: 'center' },
  refresh: { marginTop: 'auto', alignSelf: 'stretch' },
});
