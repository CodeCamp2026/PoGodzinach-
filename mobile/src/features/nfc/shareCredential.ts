import { HCESession, NFCTagType4, NFCTagType4NDEFContentType } from 'react-native-hce';

import { ensureNfcReady } from './ensureNfcReady';

/**
 * Włącza emulację tagu NFC (NDEF, rekord tekstowy z credentialem) — telefon mieszkańca działa jak karta.
 * Zwraca funkcję wyłączającą emulację; wywołaj ją przy wyjściu z ekranu.
 */
export async function startSharingCredential(credential: string, onRead?: () => void): Promise<() => Promise<void>> {
  await ensureNfcReady();
  const session = await HCESession.getInstance();
  await session.setApplication(
    new NFCTagType4({ type: NFCTagType4NDEFContentType.Text, content: credential, writable: false }),
  );
  await session.setEnabled(true);
  const removeListener = session.on(HCESession.Events.HCE_STATE_READ, () => onRead?.());

  return async () => {
    removeListener();
    await session.setEnabled(false).catch(() => undefined);
  };
}
