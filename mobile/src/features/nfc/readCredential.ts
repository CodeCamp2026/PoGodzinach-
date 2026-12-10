import { ensureNfcReady } from './ensureNfcReady';
import { loadNfcManager } from './nfcModules';

/**
 * Czeka na przyłożenie tagu NFC (np. telefonu mieszkańca emulującego tag) i zwraca tekst
 * z pierwszego rekordu NDEF — credential, ten sam co w kodzie QR. Rzuca Error z komunikatem po polsku.
 */
export async function readCredential(): Promise<string> {
  const { default: NfcManager, Ndef, NfcTech } = await ensureNfcReady();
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

/** Przerywa oczekiwanie na tag (np. operator nacisnął „Anuluj”). Bez modułu NFC nic nie robi. */
export async function cancelReadCredential(): Promise<void> {
  const lib = loadNfcManager();
  if (!lib) return;
  await lib.default.cancelTechnologyRequest().catch(() => undefined);
}
