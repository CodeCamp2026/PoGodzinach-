import { mockRequest } from '../mocks'; // MOCK
import { ApiError, type HttpMethod } from './errors';
import type { ApiErrorBody } from './types';

export { ApiError };

type QueryValue = string | number | boolean | undefined | null;

export type { HttpMethod };

export type ApiOptions = {
  method?: HttpMethod;
  body?: unknown;
  query?: Record<string, QueryValue>;
};

// Bez końcowego „/”, żeby nie skleić „//api/v1”.
const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
const USE_MOCKS = process.env.EXPO_PUBLIC_USE_MOCKS === 'true'; // MOCK

// Token trzymany w pamięci; trwały zapis (SecureStore) obsługuje src/auth.
let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

/** Wywoływane przy 401 na żądaniu z tokenem — kontekst sesji wylogowuje użytkownika. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

function cleanQuery(query: Record<string, QueryValue> = {}): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') result[key] = String(value);
  }
  return result;
}

/** Po tylu ms żądanie jest przerywane i traktowane jak brak połączenia. */
const REQUEST_TIMEOUT_MS = 15_000;

const networkError = () => new ApiError('NETWORK_ERROR', 'Brak połączenia z serwerem.');

function buildUrl(path: string, query: Record<string, string>): string {
  const params = Object.entries(query).map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  return `${API_URL}/api/v1${path}${params.length > 0 ? `?${params.join('&')}` : ''}`;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ApiErrorBody).code === 'string' &&
    typeof (value as ApiErrorBody).message === 'string'
  );
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const query = cleanQuery(options.query);

  if (USE_MOCKS) return (await mockRequest(method, path, options.body, query, authToken)) as T; // MOCK

  if (!API_URL) {
    throw new ApiError('CONFIG_ERROR', 'Brak EXPO_PUBLIC_API_URL w pliku .env.');
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const sentToken = authToken;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  // Timeout obejmuje też czytanie treści — wolny tunel potrafi zawiesić odpowiedź w połowie.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  let text: string;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    text = response.status === 204 ? '' : await response.text();
  } catch {
    throw networkError();
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 401 && sentToken) {
    onUnauthorized?.();
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (isApiErrorBody(data)) {
      throw new ApiError(data.code, data.message, response.status);
    }
    if (response.status === 401) {
      throw new ApiError('UNAUTHORIZED', 'Sesja wygasła. Zaloguj się ponownie.', 401);
    }
    if (response.status === 403) {
      throw new ApiError('FORBIDDEN', 'Brak uprawnień.', 403);
    }
    throw new ApiError('HTTP_ERROR', `Błąd serwera (${response.status}).`, response.status);
  }

  return data as T;
}
