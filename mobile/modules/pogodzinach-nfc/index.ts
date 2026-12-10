// Android: HCE (telefon mieszkańca jako karta) i czytnik ISO-DEP (telefon operatora).
// W Expo Go i na iOS modułu natywnego nie ma — `nfc` jest wtedy null.
import { requireOptionalNativeModule } from 'expo-modules-core';

export type NfcStatus = { available: boolean; enabled: boolean; hce: boolean };

export type NfcReadErrorReason = 'NOT_ACTIVE' | 'UNSUPPORTED' | 'LOST';

type Subscription = { remove: () => void };

type NfcModule = {
  getStatus(): NfcStatus;
  /** Aktywuje kartę na `ttlMs` i na jeden odczyt. */
  startCard(credential: string, ttlMs: number): void;
  stopCard(): void;
  startReader(): Promise<void>;
  stopReader(): void;
  addListener(event: 'onCardRead', listener: () => void): Subscription;
  addListener(event: 'onCredential', listener: (e: { credential: string }) => void): Subscription;
  addListener(event: 'onReadError', listener: (e: { reason: NfcReadErrorReason }) => void): Subscription;
};

export const nfc = requireOptionalNativeModule<NfcModule>('PogodzinachNfc');
