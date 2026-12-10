import type { SessionState } from './challengeSession';

export type ResultState = Extract<SessionState, { name: 'decided' | 'failed' }>;

const FAILURES = {
  network: 'Brak połączenia z serwerem. Wynik jest nieznany.',
  auth: 'Brak uprawnień lub sesja wygasła. Zaloguj się ponownie.',
  server: 'Serwer nie zwrócił decyzji. Wynik jest nieznany.',
};

export function describeResult(state: ResultState): {
  kind: 'granted' | 'denied' | 'failed';
  title: string;
  detail?: string;
} {
  if (state.name === 'failed') {
    return { kind: 'failed', title: 'Nie udało się zweryfikować', detail: FAILURES[state.cause] };
  }
  return state.decision === 'GRANTED'
    ? { kind: 'granted', title: 'Dostęp przyznany' }
    : { kind: 'denied', title: 'Dostęp odrzucony' };
}
