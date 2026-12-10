import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { verifyAccess } from '@/api/access';
import { EmptyState, Loading, Screen, colors, errorMessage, fontSize, layout, radius, spacing } from '@/components/ui';
import { VerifyResult, type VerifyOutcome } from '@/features/operator/VerifyResult';

/** Ten sam kod nie jest wysyłany ponownie przez 3 s (kamera zgłasza kod wiele razy na sekundę). */
const SAME_CODE_COOLDOWN_MS = 3000;

// Celownik wg mobile/design/screens/OperatorSkan.dc.html: ramka 250 px, narożniki 44 px, linia 5 px.
const FRAME_SIZE = 250;
const CORNER_SIZE = layout.touchSize;
const CORNER_WIDTH = 5;

export default function OperatorScan() {
  const { facilityId, facilityName } = useLocalSearchParams<{ facilityId?: string; facilityName?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [verifying, setVerifying] = useState(false);
  const [outcome, setOutcome] = useState<VerifyOutcome | null>(null);
  const busy = useRef(false);
  const lastCode = useRef<{ data: string; at: number } | null>(null);

  if (!facilityId) {
    return (
      <Screen>
        <EmptyState title="Nie wybrano obiektu" actionTitle="Wybierz obiekt" onAction={() => router.back()} />
      </Screen>
    );
  }

  async function verify(credential: string) {
    if (!facilityId) return;
    busy.current = true;
    setVerifying(true);
    try {
      setOutcome({ kind: 'response', response: await verifyAccess({ credential, method: 'QR', facilityId }) });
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
    void verify(data);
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
        <Stack.Screen options={{ headerShown: false }} />
        <VerifyResult outcome={outcome} onNext={scanNext} />
      </>
    );
  }

  const header = <Stack.Screen options={{ headerShown: true, title: 'Kontrola wejścia' }} />;

  const facilityBar = (
    <View style={styles.facilityBar}>
      <View style={styles.facilityTexts}>
        <Text style={styles.facilityLabel}>OBIEKT</Text>
        <Text style={styles.facilityName} numberOfLines={1}>
          {facilityName ?? 'Wybrany obiekt'}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Zmień obiekt"
        onPress={() => router.back()}
        style={({ pressed }) => [styles.change, pressed && styles.pressed]}
      >
        <Text style={styles.changeText}>Zmień</Text>
      </Pressable>
    </View>
  );

  if (!permission) {
    return (
      <>
        {header}
        {facilityBar}
        <Loading text="Sprawdzanie dostępu do aparatu…" />
      </>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        {header}
        {facilityBar}
        <EmptyState
          title="Brak dostępu do aparatu"
          description="Aparat jest potrzebny do skanowania kodów QR przy wejściu."
          actionTitle={permission.canAskAgain ? 'Zezwól na aparat' : 'Otwórz ustawienia'}
          onAction={() => (permission.canAskAgain ? void requestPermission() : void Linking.openSettings())}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {header}
      {facilityBar}
      <View style={styles.cameraArea}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={verifying ? undefined : onBarcodeScanned}
        />
        <View style={styles.overlay} pointerEvents="none">
          <View style={styles.frame}>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />
            <View style={styles.scanLine} />
          </View>
        </View>
        <View style={styles.hints} pointerEvents="none">
          {verifying ? (
            <>
              <ActivityIndicator color={colors.white} />
              <Text style={styles.hintMain}>Weryfikacja…</Text>
            </>
          ) : (
            <>
              <Text style={styles.hintMain}>Skieruj aparat na kod QR mieszkańca</Text>
              <Text style={styles.hintSub}>Wynik pokaże się automatycznie</Text>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  facilityBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + spacing.xs,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  facilityTexts: { flex: 1, gap: 2 },
  facilityLabel: { fontSize: fontSize.xs, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.5 },
  facilityName: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  change: {
    height: layout.accountSize,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.greenSoft,
    justifyContent: 'center',
  },
  changeText: { fontSize: fontSize.chip, fontWeight: '700', color: colors.greenInk },
  pressed: { opacity: 0.7 },
  cameraArea: { flex: 1, backgroundColor: colors.dark, overflow: 'hidden' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  frame: { width: FRAME_SIZE, height: FRAME_SIZE, justifyContent: 'center' },
  corner: { position: 'absolute', width: CORNER_SIZE, height: CORNER_SIZE, borderColor: colors.white },
  topLeft: { left: 0, top: 0, borderLeftWidth: CORNER_WIDTH, borderTopWidth: CORNER_WIDTH, borderTopLeftRadius: radius.chip },
  topRight: { right: 0, top: 0, borderRightWidth: CORNER_WIDTH, borderTopWidth: CORNER_WIDTH, borderTopRightRadius: radius.chip },
  bottomLeft: {
    left: 0,
    bottom: 0,
    borderLeftWidth: CORNER_WIDTH,
    borderBottomWidth: CORNER_WIDTH,
    borderBottomLeftRadius: radius.chip,
  },
  bottomRight: {
    right: 0,
    bottom: 0,
    borderRightWidth: CORNER_WIDTH,
    borderBottomWidth: CORNER_WIDTH,
    borderBottomRightRadius: radius.chip,
  },
  scanLine: { marginHorizontal: spacing.lg, height: 2, backgroundColor: colors.green },
  hints: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xl * 2,
    alignItems: 'center',
    gap: spacing.sm,
  },
  hintMain: { fontSize: fontSize.subtitle, fontWeight: '600', color: colors.white, textAlign: 'center' },
  hintSub: { fontSize: fontSize.chip, color: colors.borderStrong, textAlign: 'center' },
});
