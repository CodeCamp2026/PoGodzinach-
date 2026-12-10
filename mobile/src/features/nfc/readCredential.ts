import { Platform } from 'react-native';
import NfcManager, { Ndef, NfcTech } from 'react-native-nfc-manager';

/**
 * Czeka na przyłożenie tagu NFC (np. telefonu mieszkańca emulującego tag) i zwraca tekst
 * z pierwszego rekordu NDEF — credential, ten sam co w kodzie QR. Rzuca Error z komunikatem po polsku.
 */
export async function readCredential(): Promise<string> {
  if (Platform.OS !== 'android') throw new Error('Odczyt NFC jest dostępny tylko na Androidzie.');
  if (!(await NfcManager.isSupported())) throw new Error('To urządzenie nie obsługuje NFC.');
  await NfcManager.start();
  if (!(await NfcManager.isEnabled())) throw new Error('NFC jest wyłączone. Włącz NFC w ustawieniach telefonu.');

  try {
    await NfcManager.requestTechnology(NfcTech.Ndef);
    const tag = await NfcManager.getTag();
    const record = tag?.ndefMessage?.[0];
    if (!record) throw new Error('Odczytany tag nie zawiera kodu wejścia.');
    const credential = Ndef.text.decodePayload(Uint8Array.from(record.payload)).trim();
    if (!credential) throw new Error('Odczytany tag nie zawiera kodu wejścia.');
    return credential;
  } finally {
    await NfcManager.cancelTechnologyRequest().catch(() => undefined);
  }
}

/** Przerywa oczekiwanie na tag (np. operator nacisnął „Anuluj”). */
export async function cancelReadCredential(): Promise<void> {
  await NfcManager.cancelTechnologyRequest().catch(() => undefined);
}
