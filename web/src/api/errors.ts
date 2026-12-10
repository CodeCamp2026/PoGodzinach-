// Format błędu z ARCHITECTURE.md §7: { code, message }. `details` to całe ciało odpowiedzi
// (np. lista kolidujących dat przy serii firmowej).
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details: Record<string, unknown> | null = null,
  ) {
    super(message);
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Nieoczekiwany błąd. Spróbuj ponownie.';
}
