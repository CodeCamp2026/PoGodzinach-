import { ensureNfcReady } from './ensureNfcReady';
import { loadHce } from './nfcModules';

/**
 * Włącza emulację tagu NFC (NDEF, rekord tekstowy z credentialem) — telefon mieszkańca działa jak karta.
 * Zwraca funkcję wyłączającą emulację; wywołaj ją przy wyjściu z ekranu.
 */
export async function startSharingCredential(credential: string, onRead?: () => void): Promise<() => Promise<void>> {
  await ensureNfcReady();
  const hce = loadHce();
  if (!hce) throw new Error('Udostępnianie przez NFC jest niedostępne w tej wersji aplikacji — użyj kodu QR.');
  const { HCESession, NFCTagType4, NFCTagType4NDEFContentType } = hce;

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
