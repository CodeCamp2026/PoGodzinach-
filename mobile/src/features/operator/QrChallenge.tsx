import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import type { AccessDirection } from '@/api/types';
import { Badge, Button, ErrorMessage, Loading, colors, fontSize, radius, spacing } from '@/components/ui';
import { startChallengeSession, type SessionState } from '@/features/access/challengeSession';

type Props = {
  facilityId: string;
  direction: AccessDirection;
  /** Decyzja backendu dla tego kodu — ekran pokazuje ją na pełnym ekranie. */
  onDecided: (granted: boolean, reason?: string) => void;
  onNext: () => void;
};

const QR_SIZE = 260;

export function QrChallenge({ facilityId, direction, onDecided, onNext }: Props) {
  const [state, setState] = useState<SessionState>({ name: 'loading' });

  // Poza ekranem nie odpytujemy i nie wydajemy kodów.
  useFocusEffect(
    useCallback(() => startChallengeSession({ facilityId, direction }, setState), [facilityId, direction]),
  );

  useEffect(() => {
    if (state.name === 'decided') onDecided(state.granted, state.reason);
  }, [state, onDecided]);

  if (state.name === 'failed') return <ErrorMessage message={state.message} onRetry={onNext} />;

  if (state.name === 'showing') {
    return (
      <View style={styles.container}>
        <View style={styles.qrBox} accessible accessibilityLabel="Kod QR dla mieszkańca">
          <QRCode value={state.payload} size={QR_SIZE} color={colors.text} backgroundColor={colors.white} />
        </View>
        <Text style={styles.hint}>
          {direction === 'EXIT' ? 'Mieszkaniec skanuje ten kod przy wyjściu.' : 'Mieszkaniec skanuje ten kod przy wejściu.'}
        </Text>
        <View style={styles.badge}>
          <Badge label={`Kod ważny jeszcze ${state.secondsLeft} s`} tone={state.secondsLeft > 10 ? 'green' : 'gray'} />
        </View>
        {state.offline && <Text style={styles.warning}>Brak połączenia, ponawiam sprawdzanie…</Text>}
        <Button title="Nowy kod" variant="secondary" onPress={onNext} />
      </View>
    );
  }

  return <Loading text={state.name === 'checking' ? 'Sprawdzanie wyniku…' : 'Tworzenie kodu…'} />;
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  qrBox: {
    alignSelf: 'center',
    padding: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radius.tile,
    borderWidth: 2,
    borderColor: colors.green,
  },
  hint: { fontSize: fontSize.body, color: colors.text, textAlign: 'center' },
  badge: { alignItems: 'center' },
  warning: { fontSize: fontSize.sm, color: colors.redStrong, textAlign: 'center' },
});
