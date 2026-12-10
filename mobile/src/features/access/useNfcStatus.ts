import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { nfc, type NfcStatus } from '../../../modules/pogodzinach-nfc';

const read = (): NfcStatus | null => {
  try {
    return nfc?.getStatus() ?? null;
  } catch {
    return null;
  }
};

/** Dlaczego NFC jest niedostępne; null = można go użyć. */
export function useNfcUnavailableReason(needs: 'card' | 'reader'): string | null {
  const [status, setStatus] = useState(read);

  // Użytkownik mógł właśnie włączyć NFC w ustawieniach.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setStatus(read());
    });
    return () => subscription.remove();
  }, []);

  if (Platform.OS === 'ios') return 'NFC nie jest obsługiwane na iPhonie — użyj kodu QR.';
  if (!status) return 'NFC wymaga zbudowanej aplikacji (nie działa w Expo Go) — użyj kodu QR.';
  if (!status.available || (needs === 'card' && !status.hce)) return 'Ten telefon nie obsługuje NFC w tym trybie — użyj kodu QR.';
  if (!status.enabled) return 'NFC jest wyłączone w ustawieniach telefonu.';
  return null;
}
