import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { verifyNfcAccess } from '@/api/access';
import type { VerifyResponse } from '@/api/types';
import { ErrorMessage, Loading, colors, errorMessage, fontSize, spacing } from '@/components/ui';
import { AccessResult } from '@/features/access/AccessResult';
import { reasonText } from '@/features/access/reasons';
import { useNfcUnavailableReason } from '@/features/access/useNfcStatus';
import { formatTime } from '@/features/reservations/format';

import { nfc, type NfcReadErrorReason } from '../../../modules/pogodzinach-nfc';

const READ_ERRORS: Record<NfcReadErrorReason, string> = {
  NOT_ACTIVE: 'Telefon mieszkańca nie ma włączonego wejścia NFC.',
  UNSUPPORTED: 'To nie jest telefon z aplikacją Sport po dzwonku.',
  LOST: 'Przytrzymaj telefony przy sobie trochę dłużej.',
};

type State =
  | { name: 'reading'; hint?: string }
  | { name: 'verifying' }
  | { name: 'result'; response: VerifyResponse }
  | { name: 'error'; message: string };

type Props = { facilityId: string; onNext: () => void };

export function NfcReaderPanel({ facilityId, onNext }: Props) {
  const unavailable = useNfcUnavailableReason('reader');
  const [state, setState] = useState<State>({ name: 'reading' });

  useFocusEffect(
    useCallback(() => {
      if (!nfc || unavailable) return;
      const reader = nfc;
      let active = true;
      let busy = false;

      const start = () => {
        reader.startReader().catch((e) => active && setState({ name: 'error', message: errorMessage(e) }));
      };

      const subscriptions = [
        reader.addListener('onCredential', async ({ credential }) => {
          if (busy) return;
          busy = true;
          reader.stopReader();
          setState({ name: 'verifying' });
          try {
            const response = await verifyNfcAccess({ credential, method: 'NFC', facilityId });
            if (active) setState({ name: 'result', response });
          } catch (e) {
            if (active) setState({ name: 'error', message: errorMessage(e) });
          }
        }),
        reader.addListener('onReadError', ({ reason }) => {
          if (!busy) setState({ name: 'reading', hint: READ_ERRORS[reason] });
        }),
      ];
      // Moduł natywny wyłącza czytnik w tle; po powrocie włączamy go ponownie.
      const appState = AppState.addEventListener('change', (next) => {
        if (next === 'active' && !busy) start();
      });
      start();

      return () => {
        active = false;
        reader.stopReader();
        appState.remove();
        subscriptions.forEach((s) => s.remove());
      };
    }, [facilityId, unavailable]),
  );

  if (unavailable) return <Text style={styles.hint}>{unavailable}</Text>;
  if (state.name === 'verifying') return <Loading text="Weryfikacja…" />;
  if (state.name === 'error') return <ErrorMessage message={state.message} onRetry={onNext} />;

  if (state.name === 'result') {
    const { response } = state;
    const exit = response.direction === 'EXIT';
    return (
      <AccessResult
        tone={response.granted ? (exit ? 'exit' : 'granted') : 'denied'}
        title={response.granted ? (exit ? 'WYJŚCIE' : 'WEJŚCIE') : 'ODMOWA'}
        details={
          response.granted
            ? [response.facilityName, response.validUntil && `Rezerwacja do ${formatTime(response.validUntil)}`]
            : [reasonText(response.reason)]
        }
        nextLabel="Następna osoba"
        onNext={onNext}
      />
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Przyłóż telefon mieszkańca</Text>
      <Text style={styles.hint}>Wejście albo wyjście rozpozna system.</Text>
      {state.hint && <Text style={styles.warning}>{state.hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md, paddingVertical: spacing.xl },
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text, textAlign: 'center' },
  hint: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center' },
  warning: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
});
