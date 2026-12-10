import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { getReservation, issueAccessToken } from '@/api/reservations';
import type { AccessTokenResponse, Reservation } from '@/api/types';
import { Button, ErrorMessage, Loading, Screen, colors, errorMessage, fontSize, radius, spacing } from '@/components/ui';
import { formatRange, formatTime } from '@/features/reservations/format';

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
    <Screen scroll>
      <Stack.Screen options={{ title: 'Kod wejścia' }} />
      {loading ? (
        <Loading text="Generowanie kodu…" />
      ) : error || !token || !credential || !reservation ? (
        <ErrorMessage message={error ?? 'Nie udało się wygenerować kodu.'} onRetry={load} />
      ) : (
        <>
          <Text style={styles.name}>{reservation.facilityName ?? 'Obiekt sportowy'}</Text>
          <Text style={styles.time}>{formatRange(reservation.startsAt, reservation.endsAt)}</Text>
          <View style={styles.qrBox}>
            <QRCode value={credential} size={260} />
          </View>
          <Text style={styles.info}>Pokaż ten kod operatorowi przy wejściu i wyjściu.</Text>
          <Text style={styles.validity}>Kod ważny do {formatTime(token.validUntil)}</Text>
        </>
      )}
      <Button title="Odśwież kod" variant="secondary" onPress={load} disabled={loading} />
      {Platform.OS === 'android' && (
        <Button title="Wejście przez NFC" variant="secondary" onPress={() => router.push(`/reservations/${id}/nfc`)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text, textAlign: 'center' },
  time: { fontSize: fontSize.md, color: colors.text, textAlign: 'center' },
  qrBox: {
    alignSelf: 'center',
    padding: spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  info: { fontSize: fontSize.lg, fontWeight: '600', color: colors.text, textAlign: 'center' },
  validity: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'center' },
});
