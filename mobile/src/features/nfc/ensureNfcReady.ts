import { Platform } from 'react-native';
import NfcManager from 'react-native-nfc-manager';

/** Sprawdza, czy NFC jest dostępne i włączone. Rzuca Error z komunikatem po polsku. */
export async function ensureNfcReady(): Promise<void> {
  if (Platform.OS !== 'android') throw new Error('NFC jest dostępne tylko na Androidzie — użyj kodu QR.');
  if (!(await NfcManager.isSupported())) throw new Error('To urządzenie nie obsługuje NFC — użyj kodu QR.');
  await NfcManager.start();
  if (!(await NfcManager.isEnabled())) throw new Error('NFC jest wyłączone. Włącz NFC w ustawieniach telefonu.');
}
