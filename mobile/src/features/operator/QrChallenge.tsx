import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import type { AccessDirection } from '@/api/types';
import { Button, ErrorMessage, Loading, colors, fontSize, radius, spacing } from '@/components/ui';
import { AccessResult } from '@/features/access/AccessResult';
import { startChallengeSession, type SessionState } from '@/features/access/challengeSession';
import { reasonText } from '@/features/access/reasons';

type Props = {
  facilityId: string;
  direction: AccessDirection;
  onNext: () => void;
};

export function QrChallenge({ facilityId, direction, onNext }: Props) {
  const [state, setState] = useState<SessionState>({ name: 'loading' });

  // Poza ekranem nie odpytujemy i nie wydajemy kodów.
  useFocusEffect(
    useCallback(() => startChallengeSession({ facilityId, direction }, setState), [facilityId, direction]),
  );

  if (state.name === 'decided') {
    const exit = direction === 'EXIT';
    return (
      <AccessResult
        tone={state.granted ? (exit ? 'exit' : 'granted') : 'denied'}
        title={state.granted ? (exit ? 'WYJŚCIE' : 'WEJŚCIE') : 'ODMOWA'}
        details={state.granted ? [] : [reasonText(state.reason)]}
        nextLabel="Następna osoba"
        onNext={onNext}
      />
    );
  }

  if (state.name === 'failed') return <ErrorMessage message={state.message} onRetry={onNext} />;

  if (state.name === 'showing') {
    return (
      <View style={styles.container}>
        <View style={styles.qrBox} accessible accessibilityLabel="Kod QR dla mieszkańca">
          <QRCode value={state.payload} size={260} />
        </View>
        <Text style={styles.hint}>Mieszkaniec skanuje ten kod w swojej aplikacji.</Text>
        <Text style={styles.countdown}>Ważny jeszcze {state.secondsLeft} s</Text>
        {state.offline && <Text style={styles.warning}>Brak połączenia, ponawiam sprawdzanie…</Text>}
        <Button title="Nowy kod" variant="secondary" onPress={onNext} />
      </View>
    );
  }

  return <Loading text={state.name === 'loading' ? 'Tworzenie kodu…' : 'Sprawdzanie wyniku…'} />;
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  qrBox: {
    alignSelf: 'center',
    padding: spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hint: { fontSize: fontSize.md, color: colors.text, textAlign: 'center' },
  countdown: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'center' },
  warning: { fontSize: fontSize.sm, color: colors.danger, textAlign: 'center' },
});
