// Wspólny klient HTTP dla API backendu (prefix /api/v1, ARCHITECTURE.md §7).
import { USE_MOCKS } from '../config';
import { ApiError } from './errors';
import { mockRequest } from './mock';

export { ApiError, errorMessage } from './errors';

export const API_BASE = '/api/v1';

const TOKEN_KEY = 'pgd.accessToken';

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export async function apiRequest<T>(method: Method, path: string, body?: unknown): Promise<T> {
  if (USE_MOCKS) {
    return mockRequest(method, path, body, getToken()) as Promise<T>;
  }

  const token = getToken();
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      data?.code ?? 'UNKNOWN_ERROR',
      data?.message ?? `Błąd serwera (${response.status}).`,
      data,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
