// Kształty z ARCHITECTURE.md §8.7 (QR challenge).
export type Direction = 'ENTRY' | 'EXIT';

export type CreateChallengeRequest = {
  facilityId: string;
  direction: Direction;
};

export type Challenge = {
  challengeId: string;
  code: string;
  expiresAt: string;
};

export type ChallengeStatus = 'PENDING' | 'GRANTED' | 'DENIED' | 'EXPIRED';

export type FailureCause = 'network' | 'auth' | 'server';

export type ApiResult<T> = { ok: true; value: T } | { ok: false; cause: FailureCause };

/**
 * Klient HTTP wspólnej aplikacji: dokleja adres API i sesję zalogowanego
 * użytkownika. Ekran operatora nie ma własnego logowania ani tokenów.
 */
export type AuthorizedFetch = (path: string, init: RequestInit) => Promise<Response>;
