// Kształty z ARCHITECTURE.md §8.7 (POST /api/v1/access/verify).
export type AccessMethod = 'QR' | 'NFC';

export type VerifyRequest = {
  credential: string;
  method: AccessMethod;
  facilityId: string;
};

export type AccessGranted = {
  granted: true;
  result: 'ACCESS_GRANTED';
  reservationId: string;
  facilityName: string;
  validUntil: string;
};

export type AccessDenied = {
  granted: false;
  result: 'ACCESS_DENIED';
  reason: string;
};

export type VerificationOutcome =
  | { kind: 'granted'; response: AccessGranted }
  | { kind: 'denied'; response: AccessDenied }
  | { kind: 'failed'; cause: 'network' | 'auth' | 'server' };

/**
 * Klient HTTP wspólnej aplikacji: dokleja adres API i sesję zalogowanego
 * użytkownika. Ekran operatora nie ma własnego logowania ani tokenów.
 */
export type AuthorizedFetch = (path: string, init: RequestInit) => Promise<Response>;
