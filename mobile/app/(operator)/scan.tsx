import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { verifyAccess } from '@/api/access';
import type { AccessMethod } from '@/api/types';
import { Button, EmptyState, ErrorMessage, Loading, Screen, colors, errorMessage, fontSize, spacing } from '@/components/ui';
import { isNfcModuleAvailable } from '@/features/nfc/nfcModules';
import { cancelReadCredential, readCredential } from '@/features/nfc/readCredential';
import { VerifyResult, type VerifyOutcome } from '@/features/operator/VerifyResult';

/** Ten sam kod nie jest wysyłany ponownie przez 3 s (kamera zgłasza kod wiele razy na sekundę). */
const SAME_CODE_COOLDOWN_MS = 3000;

/** W Expo Go i na iOS nie ma modułu NFC — przycisk „Odczytaj NFC” jest wtedy ukryty. */
const NFC_AVAILABLE = isNfcModuleAvailable();

export default function OperatorScan() {
  const { facilityId, facilityName } = useLocalSearchParams<{ facilityId?: string; facilityName?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [verifying, setVerifying] = useState(false);
  const [outcome, setOutcome] = useState<VerifyOutcome | null>(null);
  const [nfcReading, setNfcReading] = useState(false);
  const [nfcError, setNfcError] = useState<string | null>(null);
  const busy = useRef(false);
  const lastCode = useRef<{ data: string; at: number } | null>(null);

  // Opuszczenie ekranu przerywa ewentualne oczekiwanie na tag NFC.
  useEffect(() => () => void cancelReadCredential(), []);

  if (!facilityId) {
    return (
      <Screen>
        <EmptyState title="Nie wybrano obiektu" actionTitle="Wybierz obiekt" onAction={() => router.back()} />
      </Screen>
    );
  }

  async function verify(credential: string, method: AccessMethod) {
    if (!facilityId) return;
    busy.current = true;
    setVerifying(true);
    try {
      setOutcome({ kind: 'response', response: await verifyAccess({ credential, method, facilityId }) });
    } catch (e) {
      setOutcome({ kind: 'error', message: errorMessage(e) });
    } finally {
      setVerifying(false);
    }
  }

  function onBarcodeScanned({ data }: BarcodeScanningResult) {
    if (busy.current || !data) return;
    const now = Date.now();
    if (lastCode.current && lastCode.current.data === data && now - lastCode.current.at < SAME_CODE_COOLDOWN_MS) return;
    lastCode.current = { data, at: now };
    void verify(data, 'QR');
  }

  async function readNfc() {
    busy.current = true;
    setNfcError(null);
    setNfcReading(true);
    let credential: string | null = null;
    try {
      credential = await readCredential();
    } catch (e) {
      // Anulowanie przez operatora też kończy się błędem biblioteki — wtedy nie pokazujemy komunikatu.
      if (busy.current) setNfcError(errorMessage(e));
    } finally {
      setNfcReading(false);
    }
    if (credential) await verify(credential, 'NFC');
    else busy.current = false;
  }

  function cancelNfc() {
    busy.current = false;
    setNfcReading(false);
    void cancelReadCredential();
  }

  function scanNext() {
    // Odliczanie 3 s liczone od zamknięcia wyniku, żeby ten sam kod przed kamerą nie poszedł od razu drugi raz.
    if (lastCode.current) lastCode.current.at = Date.now();
    setOutcome(null);
    busy.current = false;
  }

  if (outcome) {
    return (
      <>
        <Stack.Screen options={{ title: facilityName ?? 'Wynik' }} />
        <VerifyResult outcome={outcome} onNext={scanNext} />
      </>
    );
  }

  if (!permission) return <Loading text="Sprawdzanie dostępu do aparatu…" />;

  if (!permission.granted) {
    return (
      <Screen>
        <EmptyState
          title="Brak dostępu do aparatu"
          description="Aparat jest potrzebny do skanowania kodów QR przy wejściu."
          actionTitle={permission.canAskAgain ? 'Zezwól na aparat' : 'Otwórz ustawienia'}
          onAction={() => (permission.canAskAgain ? void requestPermission() : void Linking.openSettings())}
        />
      </Screen>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: facilityName ?? 'Skanowanie' }} />
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={verifying || nfcReading ? undefined : onBarcodeScanned}
      />
      <View style={styles.panel}>
        {verifying ? (
          <Loading text="Weryfikacja…" />
        ) : nfcReading ? (
          <>
            <Text style={styles.hint}>Przyłóż telefon mieszkańca do tyłu tego telefonu.</Text>
            <Button title="Anuluj odczyt NFC" variant="secondary" onPress={cancelNfc} />
          </>
        ) : (
          <>
            <Text style={styles.hint}>Skieruj aparat na kod QR mieszkańca.</Text>
            {nfcError && <ErrorMessage message={nfcError} />}
            {NFC_AVAILABLE && <Button title="Odczytaj NFC" onPress={() => void readNfc()} />}
            <Button title="Zmień obiekt" variant="secondary" onPress={() => router.back()} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  camera: { flex: 1 },
  panel: { padding: spacing.md, gap: spacing.md, minHeight: 160 },
  hint: { fontSize: fontSize.md, color: colors.text, textAlign: 'center' },
});
