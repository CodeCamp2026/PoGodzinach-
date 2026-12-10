import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { AccessResult } from './AccessResult';
import { ActionButton } from './ActionButton';
import { startChallengeSession, type SessionState } from './challengeSession';
import type { AuthorizedFetch, Direction } from './types';

type Props = {
  authorizedFetch: AuthorizedFetch;
  facilityId: string;
  direction: Direction;
  onNext: () => void;
};

export function ChallengeView({ authorizedFetch, facilityId, direction, onNext }: Props) {
  const [state, setState] = useState<SessionState>({ name: 'loading' });

  useEffect(
    () => startChallengeSession(authorizedFetch, { facilityId, direction }, setState),
    [authorizedFetch, facilityId, direction],
  );

  if (state.name === 'decided' || state.name === 'failed') {
    return (
      <View style={styles.container}>
        <AccessResult state={state} />
        <ActionButton label={state.name === 'decided' ? 'Następna osoba' : 'Spróbuj ponownie'} onPress={onNext} />
      </View>
    );
  }

  if (state.name === 'showing') {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>Poproś o zeskanowanie kodu w aplikacji</Text>
        <View accessible accessibilityLabel="Kod QR dostępu" style={styles.code}>
          <QRCode value={state.payload} size={260} />
        </View>
        <Text style={styles.countdown}>Ważny jeszcze {state.secondsLeft} s</Text>
        {state.offline && <Text style={styles.warning}>Brak połączenia, ponawiam sprawdzanie…</Text>}
      </View>
    );
  }

  return (
    <View style={[styles.container, styles.waiting]}>
      <ActivityIndicator size="large" />
      <Text style={styles.text}>{state.name === 'loading' ? 'Tworzenie kodu…' : 'Sprawdzanie wyniku…'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  waiting: { paddingVertical: 40 },
  text: { fontSize: 17, textAlign: 'center' },
  code: { alignSelf: 'center', backgroundColor: '#ffffff', padding: 20, borderRadius: 12 },
  countdown: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
  warning: { color: '#a16207', textAlign: 'center' },
});
