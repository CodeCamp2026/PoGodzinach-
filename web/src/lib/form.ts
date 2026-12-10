// Polska odmiana: plural(1, 'lekcja', 'lekcje', 'lekcji') → „1 lekcja”, 3 → „3 lekcje”, 5 → „5 lekcji”.
export function plural(n: number, one: string, few: string, many: string): string {
  const lastTwo = n % 100;
  const last = n % 10;
  const word = n === 1 ? one : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
  return `${n} ${word}`;
}

// Pomocnicze do formularzy: puste pole liczbowe = null.

export function parseOptionalNumber(value: string): number | null | 'invalid' {
  const trimmed = value.trim().replace(',', '.');
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : 'invalid';
}

export const numberToField = (n: number | null) => (n === null ? '' : String(n));

export function validateCoordinates(lat: number | null | 'invalid', lng: number | null | 'invalid'): string | null {
  if (lat === 'invalid' || lng === 'invalid') return 'Współrzędne muszą być liczbami.';
  if ((lat === null) !== (lng === null)) return 'Podaj obie współrzędne albo żadnej.';
  if (lat !== null && (lat < -90 || lat > 90)) return 'Szerokość geograficzna musi być w zakresie -90…90.';
  if (lng !== null && (lng < -180 || lng > 180)) return 'Długość geograficzna musi być w zakresie -180…180.';
  return null;
}
