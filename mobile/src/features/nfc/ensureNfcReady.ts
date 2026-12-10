import { loadNfcManager } from './nfcModules';

type NfcManagerLib = NonNullable<ReturnType<typeof loadNfcManager>>;

/** Sprawdza, czy NFC jest dostępne i włączone; zwraca załadowany moduł. Rzuca Error z komunikatem po polsku. */
export async function ensureNfcReady(): Promise<NfcManagerLib> {
  const lib = loadNfcManager();
  if (!lib) throw new Error('NFC jest niedostępne w tej wersji aplikacji (Android, dev build) — użyj kodu QR.');
  const NfcManager = lib.default;
  if (!(await NfcManager.isSupported())) throw new Error('To urządzenie nie obsługuje NFC — użyj kodu QR.');
  await NfcManager.start();
  if (!(await NfcManager.isEnabled())) throw new Error('NFC jest wyłączone. Włącz NFC w ustawieniach telefonu.');
  return lib;
}
