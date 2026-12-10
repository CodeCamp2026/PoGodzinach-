import type {
  ApiResult,
  AuthorizedFetch,
  Challenge,
  ChallengeStatus,
  CreateChallengeRequest,
} from './types';

export const CHALLENGES_PATH = '/api/v1/access/challenges';
export const QR_PREFIX = 'pgd-access:v1:';
const TIMEOUT_MS = 10_000;
const STATUSES: readonly string[] = ['PENDING', 'GRANTED', 'DENIED', 'EXPIRED'];

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

export const qrPayload = (code: string): string => `${QR_PREFIX}${code}`;

async function request<T>(
  authorizedFetch: AuthorizedFetch,
  path: string,
  init: RequestInit,
  parse: (body: Json) => T | null,
): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await authorizedFetch(path, { ...init, signal: controller.signal });
    if (response.status === 401 || response.status === 403) return { ok: false, cause: 'auth' };
    const body: unknown = await response.json().catch(() => null);
    const value = response.ok && isObject(body) ? parse(body) : null;
    return value === null ? { ok: false, cause: 'server' } : { ok: true, value };
  } catch {
    // Bez logowania błędu: odpowiedź i żądanie dotyczą kodu dostępu.
    return { ok: false, cause: 'network' };
  } finally {
    clearTimeout(timer);
  }
}

export function createChallenge(
  authorizedFetch: AuthorizedFetch,
  body: CreateChallengeRequest,
): Promise<ApiResult<Challenge>> {
  return request(
    authorizedFetch,
    CHALLENGES_PATH,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    ({ challengeId, code, expiresAt }) =>
      isText(challengeId) && isText(code) && isText(expiresAt) ? { challengeId, code, expiresAt } : null,
  );
}

/** Decyzję podejmuje wyłącznie backend; nieznany status to błąd, nie wynik. */
export function getChallengeStatus(
  authorizedFetch: AuthorizedFetch,
  challengeId: string,
): Promise<ApiResult<ChallengeStatus>> {
  return request(
    authorizedFetch,
    `${CHALLENGES_PATH}/${encodeURIComponent(challengeId)}`,
    { method: 'GET' },
    (body) =>
      body.challengeId === challengeId && STATUSES.includes(body.status as string)
        ? (body.status as ChallengeStatus)
        : null,
  );
}
