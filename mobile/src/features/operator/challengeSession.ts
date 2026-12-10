import { createChallenge, getChallengeStatus, qrPayload } from './operatorAccessService';
import type { AuthorizedFetch, CreateChallengeRequest, FailureCause } from './types';

export const TTL_MS = 60_000;
export const POLL_MS = 1_000;
/** Ile czekać po wygaśnięciu na ostateczny status, zanim uznamy wynik za nieznany. */
export const GRACE_MS = 15_000;

export type SessionState =
  | { name: 'loading' }
  | { name: 'showing'; payload: string; secondsLeft: number; offline: boolean }
  | { name: 'checking' }
  | { name: 'decided'; decision: 'GRANTED' | 'DENIED' }
  | { name: 'failed'; cause: FailureCause };

/**
 * Jedna obsługiwana osoba: tworzy challenge, odlicza, odpytuje o wynik i po
 * wygaśnięciu bez decyzji tworzy następny. Zwraca funkcję zatrzymującą.
 */
export function startChallengeSession(
  authorizedFetch: AuthorizedFetch,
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
    // Odliczamy od wysłania żądania, więc zegar telefonu nie ma znaczenia.
    const deadline = Date.now() + TTL_MS;
    const created = await createChallenge(authorizedFetch, request);
    if (stopped) return;
    if (!created.ok) return finish({ name: 'failed', cause: created.cause });

    const { challengeId, code } = created.value;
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
      const result = await getChallengeStatus(authorizedFetch, challengeId);
      if (stopped) return;
      if (result.ok) {
        if (result.value === 'GRANTED' || result.value === 'DENIED') {
          return finish({ name: 'decided', decision: result.value });
        }
        if (result.value === 'EXPIRED') return void issue();
      } else if (result.cause === 'auth') {
        return finish({ name: 'failed', cause: 'auth' });
      }
      // Bez ostatecznej odpowiedzi nie wydajemy nowego kodu: ktoś mógł wejść.
      if (Date.now() >= deadline + GRACE_MS) {
        return finish({ name: 'failed', cause: result.ok ? 'server' : result.cause });
      }
      offline = !result.ok;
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
