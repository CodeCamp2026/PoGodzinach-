import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { issueAccessToken } from '@/api/reservations';
import { EmptyState, ErrorMessage, Loading, Screen, colors, errorMessage, fontSize, radius, spacing } from '@/components/ui';
import { isNfcModuleAvailable } from '@/features/nfc/nfcModules';
import { startSharingCredential } from '@/features/nfc/shareCredential';

/** iOS i Expo Go nie mają modułów NFC/HCE — wtedy ekran tylko informuje i nie wydaje nowego tokenu. */
const NFC_AVAILABLE = isNfcModuleAvailable();

type State = { kind: 'starting' } | { kind: 'active'; validUntil: string } | { kind: 'error'; message: string };

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

// Telefon mieszkańca udaje tag NFC z credentialem, dopóki ten ekran jest otwarty.
export default function ReservationNfc() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [state, setState] = useState<State>({ kind: 'starting' });
  const [read, setRead] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!NFC_AVAILABLE || !id) return;
    let cancelled = false;
    let stop: (() => Promise<void>) | null = null;

    setState({ kind: 'starting' });
    setRead(false);
    (async () => {
      try {
        // Nowy credential — poprzedni kod QR przestaje działać (zamierzone).
        const token = await issueAccessToken(id);
        const stopSharing = await startSharingCredential(token.credential, () => setRead(true));
        if (cancelled) {
          await stopSharing();
          return;
        }
        stop = stopSharing;
        setState({ kind: 'active', validUntil: token.validUntil });
      } catch (e) {
        if (!cancelled) setState({ kind: 'error', message: errorMessage(e) });
      }
    })();

    return () => {
      cancelled = true;
      void stop?.();
    };
  }, [id, attempt]);

  const title = <Stack.Screen options={{ title: 'Wejście przez NFC' }} />;

  if (!NFC_AVAILABLE) {
    return (
      <Screen>
        {title}
        <EmptyState
          title={Platform.OS === 'android' ? 'NFC niedostępne w tej wersji aplikacji' : 'NFC dostępne tylko na Androidzie'}
          description="Użyj kodu QR."
        />
      </Screen>
    );
  }

  if (state.kind === 'starting') {
    return (
      <>
        {title}
        <Loading text="Przygotowywanie NFC…" />
      </>
    );
  }

  if (state.kind === 'error') {
    return (
      <Screen>
        {title}
        <ErrorMessage message={state.message} onRetry={() => setAttempt((a) => a + 1)} />
      </Screen>
    );
  }

  return (
    <Screen>
      {title}
      <View style={styles.box}>
        <Text style={styles.status}>NFC aktywne</Text>
        <Text style={styles.instruction}>Przyłóż telefon do telefonu operatora</Text>
        <Text style={styles.muted}>Kod ważny do {formatTime(state.validUntil)}. Nie zamykaj tego ekranu.</Text>
        {read && <Text style={styles.read}>Odczytano — wynik zobaczy operator.</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.successBackground,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  status: { fontSize: fontSize.lg, fontWeight: '700', color: colors.success },
  instruction: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text, textAlign: 'center' },
  muted: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center' },
  read: { fontSize: fontSize.md, fontWeight: '600', color: colors.success, textAlign: 'center' },
});
