/** Krótki numer rezerwacji do pokazania człowiekowi (początek UUID), np. „PG-3F9A1C02”. Nie służy do wejścia. */
export function ticketNumber(reservationId: string): string {
  return `PG-${reservationId.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}
