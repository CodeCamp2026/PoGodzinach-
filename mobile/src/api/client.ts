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

  if (!API_URL) {
    console.error(`!! [API] ${method} ${path} - brak EXPO_PUBLIC_API_URL`);
    throw new ApiError('CONFIG_ERROR', 'Brak EXPO_PUBLIC_API_URL w pliku .env.');
  }

  const url = buildUrl(path, query);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const sentToken = authToken;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

<<<<<<< HEAD
  // Timeout obejmuje też czytanie treści — wolny tunel potrafi zawiesić odpowiedź w połowie.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
=======
  const startedAt = Date.now();
  console.log(`| LOG > ${method} ${url}`);

>>>>>>> 6c87047 (feat: add frontend logging)
  let response: Response;
  let text: string;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
<<<<<<< HEAD
    text = response.status === 204 ? '' : await response.text();
  } catch {
    throw networkError();
  } finally {
    clearTimeout(timeout);
=======
  } catch (error) {
    const ms = Date.now() - startedAt;
    console.error(`!! ${method} ${url} NETWORK_ERROR (${ms}ms)`);
    console.error(error);
    throw new ApiError('NETWORK_ERROR', 'Brak połączenia z serwerem.');
>>>>>>> 6c87047 (feat: add frontend logging)
  }

  const ms = Date.now() - startedAt;
  console.log(`| LOG < ${method} ${url} ${response.status} (${ms}ms)`);

  if (response.status === 401 && sentToken) {
    console.warn(`! ${method} ${path} -> 401, wygaszanie lokalnej sesji`);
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
      console.warn(`! ${method} ${path} -> odpowiedź nie jest poprawnym JSON`);
      data = null;
    }
  }

  if (!response.ok) {
    if (isApiErrorBody(data)) {
      console.error(`!! ${method} ${url} ${response.status} ${data.code}: ${data.message}`);
      throw new ApiError(data.code, data.message, response.status);
    }
    if (response.status === 401) {
      console.error(`!! ${method} ${url} 401 UNAUTHORIZED`);
      throw new ApiError('UNAUTHORIZED', 'Sesja wygasła. Zaloguj się ponownie.', 401);
    }
    if (response.status === 403) {
      console.error(`!! ${method} ${url} 403 FORBIDDEN`);
      throw new ApiError('FORBIDDEN', 'Brak uprawnień.', 403);
    }
    console.error(`!! ${method} ${url} ${response.status} HTTP_ERROR`);
    throw new ApiError('HTTP_ERROR', `Błąd serwera (${response.status}).`, response.status);
  }

  return data as T;
}
