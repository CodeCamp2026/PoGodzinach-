import type {
  AccessDenied,
  AccessGranted,
  AuthorizedFetch,
  VerificationOutcome,
  VerifyRequest,
} from './types';

export const VERIFY_PATH = '/api/v1/access/verify';
const TIMEOUT_MS = 10_000;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null;

function isGranted(body: Json): boolean {
  return (
    body.granted === true &&
    body.result === 'ACCESS_GRANTED' &&
    typeof body.reservationId === 'string' &&
    typeof body.facilityName === 'string' &&
    typeof body.validUntil === 'string'
  );
}

function isDenied(body: Json): boolean {
  return body.granted === false && body.result === 'ACCESS_DENIED' && typeof body.reason === 'string';
}

/** Wysyła poświadczenie do backendu. Dostęp przyznaje wyłącznie jego odpowiedź. */
export async function verifyAccess(
  authorizedFetch: AuthorizedFetch,
  request: VerifyRequest,
  timeoutMs = TIMEOUT_MS,
): Promise<VerificationOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await authorizedFetch(VERIFY_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
    const body: unknown = await response.json().catch(() => null);

    if (isObject(body)) {
      // Przyznanie tylko przy statusie 2xx i pełnym kształcie z kontraktu.
      if (response.ok && isGranted(body)) {
        return { kind: 'granted', response: body as AccessGranted };
      }
      // Kontrakt nie określa statusu HTTP odmowy, więc liczy się kształt.
      if (isDenied(body)) {
        return { kind: 'denied', response: body as AccessDenied };
      }
    }
    const unauthorized = response.status === 401 || response.status === 403;
    return { kind: 'failed', cause: unauthorized ? 'auth' : 'server' };
  } catch {
    // Bez logowania błędu: żądanie zawiera poświadczenie.
    return { kind: 'failed', cause: 'network' };
  } finally {
    clearTimeout(timer);
  }
}
