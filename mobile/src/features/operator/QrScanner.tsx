import { CameraView, useCameraPermissions } from 'expo-camera';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from './ActionButton';

type Props = { onCredential: (credential: string) => void; onCancel: () => void };

export function QrScanner({ onCredential, onCancel }: Props) {
  const [permission, requestPermission] = useCameraPermissions();

  if (!permission?.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>
          {permission ? 'Aby skanować kody, zezwól aplikacji na użycie aparatu.' : 'Sprawdzanie dostępu do aparatu…'}
        </Text>
        {permission?.canAskAgain && <ActionButton label="Zezwól na aparat" onPress={requestPermission} />}
        {permission && !permission.canAskAgain && (
          <ActionButton label="Otwórz ustawienia" onPress={() => Linking.openSettings()} />
        )}
        <ActionButton label="Anuluj" onPress={onCancel} secondary />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.text}>Skieruj aparat na kod QR</Text>
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (data.trim()) onCredential(data);
        }}
      />
      <ActionButton label="Anuluj" onPress={onCancel} secondary />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  text: { fontSize: 17, textAlign: 'center' },
  camera: { width: '100%', aspectRatio: 3 / 4, borderRadius: 12, overflow: 'hidden' },
});
