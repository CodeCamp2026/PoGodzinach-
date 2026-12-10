import { createChallenge, getChallengeStatus } from '@/api/access';
import { ApiError } from '@/api/errors';
import type { CreateChallengeRequest } from '@/api/types';

import { qrPayload } from './qr';

export const TTL_MS = 60_000;
export const POLL_MS = 1_000;
/** Ile czekać po wygaśnięciu na ostateczny status, zanim uznamy wynik za nieznany. */
export const GRACE_MS = 15_000;
const REQUEST_TIMEOUT_MS = 10_000;

export type SessionState =
  | { name: 'loading' }
  | { name: 'showing'; payload: string; secondsLeft: number; offline: boolean }
  | { name: 'checking' }
  | { name: 'decided'; granted: boolean; reason?: string }
  | { name: 'failed'; message: string };

const UNKNOWN = 'Nie udało się pobrać wyniku. Sprawdź połączenie i wygeneruj nowy kod.';

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new ApiError('NETWORK_ERROR', 'Serwer nie odpowiada.')), REQUEST_TIMEOUT_MS);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** Błędy, po których dalsze odpytywanie nie ma sensu. */
const isFinal = (e: unknown) => e instanceof ApiError && [401, 403, 404].includes(e.status ?? 0);

/**
 * Jedna obsługiwana osoba: tworzy challenge, odlicza, odpytuje o wynik i po
 * wygaśnięciu bez decyzji tworzy następny. Zwraca funkcję zatrzymującą.
 */
export function startChallengeSession(
  request: CreateChallengeRequest,
  onState: (state: SessionState) => void,
): () => void {
  let stopped = false;
  let pollTimer: ReturnType<typeof setTimeout> | undefined;
  let countdownTimer: ReturnType<typeof setInterval> | undefined;

  const clearTimers = () => {
    clearTimeout(pollTimer);
    clearInterval(countdownTimer);
  };

  const finish = (state: SessionState) => {
    clearTimers();
    onState(state);
  };

  const issue = async () => {
    clearTimers();
    onState({ name: 'loading' });
    // Odliczamy od wysłania żądania, więc zegar telefonu nie musi zgadzać się z serwerem.
    const deadline = Date.now() + TTL_MS;
    let challenge;
    try {
      challenge = await withTimeout(createChallenge(request));
    } catch (e) {
      if (!stopped) finish({ name: 'failed', message: e instanceof Error ? e.message : UNKNOWN });
      return;
    }
    if (stopped) return;

    const { challengeId, code } = challenge;
    let offline = false;
    const show = () => {
      const secondsLeft = Math.ceil((deadline - Date.now()) / 1000);
      onState(
        secondsLeft > 0
          ? { name: 'showing', payload: qrPayload(code), secondsLeft, offline }
          : { name: 'checking' },
      );
    };

    const poll = async () => {
      let failed = false;
      try {
        const { status, reason } = await withTimeout(getChallengeStatus(challengeId));
        if (stopped) return;
        if (status === 'GRANTED' || status === 'DENIED') {
          return finish({ name: 'decided', granted: status === 'GRANTED', reason: reason ?? undefined });
        }
        if (status === 'EXPIRED') return void issue();
      } catch (e) {
        if (stopped) return;
        if (isFinal(e)) return finish({ name: 'failed', message: (e as Error).message });
        failed = true;
      }
      // Bez ostatecznej odpowiedzi nie wydajemy nowego kodu: ktoś mógł wejść.
      if (Date.now() >= deadline + GRACE_MS) return finish({ name: 'failed', message: UNKNOWN });
      offline = failed;
      show();
      pollTimer = setTimeout(poll, POLL_MS);
    };

    show();
    countdownTimer = setInterval(show, 1_000);
    pollTimer = setTimeout(poll, POLL_MS);
  };

  void issue();
  return () => {
    stopped = true;
    clearTimers();
  };
}
