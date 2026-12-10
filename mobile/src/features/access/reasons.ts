const REASONS: Record<string, string> = {
  TOKEN_INVALID: 'Poświadczenie jest nieprawidłowe.',
  TOKEN_REVOKED: 'Poświadczenie zostało unieważnione.',
  TOKEN_EXPIRED: 'Poświadczenie wygasło.',
  TOKEN_NOT_YET_VALID: 'Jest jeszcze za wcześnie na tę rezerwację.',
  TOKEN_ALREADY_USED: 'Wejście i wyjście z tej rezerwacji zostały już wykorzystane.',
  NOT_TOKEN_OWNER: 'Poświadczenie należy do innego konta.',
  RESERVATION_NOT_FOUND: 'Nie znaleziono rezerwacji.',
  RESERVATION_NOT_CONFIRMED: 'Rezerwacja nie jest potwierdzona.',
  FACILITY_MISMATCH: 'Rezerwacja dotyczy innego obiektu.',
  OUTSIDE_RESERVATION_WINDOW: 'Poza godzinami rezerwacji.',
  ENTRY_REQUIRED: 'Najpierw trzeba zarejestrować wejście.',
  DIRECTION_MISMATCH: 'Wejście lub wyjście zostało już zarejestrowane.',
};

export function reasonText(reason: string | undefined): string {
  if (!reason) return 'Odmowa dostępu.';
  return REASONS[reason] ?? `Odmowa dostępu (${reason}).`;
}
