import type { VerificationOutcome } from './types';

const DENIAL_REASONS: Record<string, string> = {
  TOKEN_EXPIRED: 'Poświadczenie wygasło.',
  TOKEN_REVOKED: 'Poświadczenie zostało unieważnione.',
};

const FAILURES = {
  network: 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.',
  auth: 'Brak uprawnień lub sesja wygasła. Zaloguj się ponownie.',
  server: 'Serwer nie zwrócił decyzji. Spróbuj ponownie.',
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('pl-PL');
}

export function describeOutcome(outcome: VerificationOutcome): { title: string; details: string[] } {
  switch (outcome.kind) {
    case 'granted':
      return {
        title: 'Dostęp przyznany',
        details: [outcome.response.facilityName, `Ważne do: ${formatTime(outcome.response.validUntil)}`],
      };
    case 'denied':
      return {
        title: 'Dostęp odrzucony',
        details: [DENIAL_REASONS[outcome.response.reason] ?? 'Backend odmówił dostępu.'],
      };
    case 'failed':
      return { title: 'Nie udało się zweryfikować', details: [FAILURES[outcome.cause]] };
  }
}
