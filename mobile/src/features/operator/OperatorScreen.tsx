import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { canUseOperatorScreen } from './access';
import { AccessResult } from './AccessResult';
import { ActionButton } from './ActionButton';
import { NfcSimulation } from './NfcSimulation';
import { verifyAccess } from './operatorAccessService';
import { QrScanner } from './QrScanner';
import { createSingleFlight } from './singleFlight';
import type { AccessMethod, AuthorizedFetch, VerificationOutcome } from './types';

export type OperatorScreenProps = {
  /** Rola z istniejącej sesji (GET /api/v1/auth/me). */
  systemRole: string;
  /** Obiekt, przy którym stoi operator. */
  facility: { id: string; name?: string };
  authorizedFetch: AuthorizedFetch;
  /** Powrót lub wylogowanie według wspólnej nawigacji. */
  exit: { label: string; onPress: () => void };
  /** Włącza ręczną symulację NFC; tylko do pokazów i developmentu. */
  nfcSimulation?: boolean;
};

type ScreenState =
  | { name: 'home' }
  | { name: 'qr' }
  | { name: 'nfc' }
  | { name: 'verifying' }
  | { name: 'result'; method: AccessMethod; outcome: VerificationOutcome };

export function OperatorScreen({ systemRole, facility, authorizedFetch, exit, nfcSimulation }: OperatorScreenProps) {
  const [view, setView] = useState<ScreenState>({ name: 'home' });
  const [runOnce] = useState(createSingleFlight);

  if (!canUseOperatorScreen(systemRole)) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Brak dostępu</Text>
        <ActionButton label={exit.label} onPress={exit.onPress} secondary />
      </View>
    );
  }

  const verify = (credential: string, method: AccessMethod) =>
    runOnce(async () => {
      setView({ name: 'verifying' });
      const outcome = await verifyAccess(authorizedFetch, { credential, method, facilityId: facility.id });
      setView({ name: 'result', method, outcome });
    });

  const goHome = () => setView({ name: 'home' });

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Kontrola wejścia</Text>
      {facility.name && <Text style={styles.subtitle}>{facility.name}</Text>}

      {view.name === 'qr' && <QrScanner onCredential={(code) => verify(code, 'QR')} onCancel={goHome} />}
      {view.name === 'nfc' && <NfcSimulation onCredential={(code) => verify(code, 'NFC')} onCancel={goHome} />}
      {view.name === 'verifying' && (
        <View style={styles.verifying}>
          <ActivityIndicator size="large" />
          <Text style={styles.subtitle}>Weryfikacja…</Text>
        </View>
      )}
      {view.name === 'result' && (
        <>
          {view.method === 'NFC' && <Text style={styles.subtitle}>Wynik dla symulacji NFC</Text>}
          <AccessResult outcome={view.outcome} />
          <ActionButton
            label={view.method === 'QR' ? 'Skanuj kolejny kod' : 'Kolejna symulacja NFC'}
            onPress={() => setView(view.method === 'QR' ? { name: 'qr' } : { name: 'nfc' })}
          />
        </>
      )}

      {(view.name === 'home' || view.name === 'result') && (
        <>
          {view.name === 'home' && <ActionButton label="Skanuj kod QR" onPress={() => setView({ name: 'qr' })} />}
          {nfcSimulation ? (
            <ActionButton label="Odczyt NFC (symulacja)" onPress={() => setView({ name: 'nfc' })} secondary />
          ) : (
            <Text style={styles.note}>Odczyt NFC nie jest dostępny w tej wersji aplikacji.</Text>
          )}
          <ActionButton label={exit.label} onPress={exit.onPress} secondary />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, gap: 16 },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 17, textAlign: 'center' },
  verifying: { gap: 12, paddingVertical: 40 },
  note: { color: '#6b7280', textAlign: 'center' },
});
