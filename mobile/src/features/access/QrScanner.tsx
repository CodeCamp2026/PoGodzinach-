import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Button, EmptyState, Loading, Screen, colors, fontSize, spacing } from '@/components/ui';

import { parseQr } from './qr';

type Props = {
  /** Wywoływane raz, z kodem challenge bez prefiksu. */
  onCode: (code: string) => void;
  onCancel: () => void;
};

export function QrScanner({ onCode, onCancel }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [foreign, setForeign] = useState(false);
  const done = useRef(false);

  if (!permission) return <Loading text="Sprawdzanie dostępu do aparatu…" />;

  if (!permission.granted) {
    return (
      <Screen>
        <EmptyState
          title="Brak dostępu do aparatu"
          description="Aparat jest potrzebny do zeskanowania kodu pracownika."
          actionTitle={permission.canAskAgain ? 'Zezwól na aparat' : 'Otwórz ustawienia'}
          onAction={() => (permission.canAskAgain ? void requestPermission() : void Linking.openSettings())}
        />
        <Button title="Anuluj" variant="secondary" onPress={onCancel} />
      </Screen>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          // Kamera zgłasza ten sam kod wiele razy na sekundę.
          if (done.current) return;
          const code = parseQr(data);
          if (!code) return setForeign(true);
          done.current = true;
          onCode(code);
        }}
      />
      <View style={styles.panel}>
        <Text style={styles.hint}>
          {foreign ? 'To nie jest kod wejścia. Zeskanuj kod z telefonu pracownika.' : 'Zeskanuj kod z telefonu pracownika.'}
        </Text>
        <Button title="Anuluj" variant="secondary" onPress={onCancel} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  camera: { flex: 1 },
  panel: { padding: spacing.md, gap: spacing.md },
  hint: { fontSize: fontSize.md, color: colors.text, textAlign: 'center' },
});
