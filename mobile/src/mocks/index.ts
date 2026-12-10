// MOCK — odpowiedzi testowe API, włączane przez EXPO_PUBLIC_USE_MOCKS=true w .env.
// Cały katalog src/mocks/ jest usuwany przed demo.
import { ApiError, type HttpMethod } from '../api/errors';
import { accessHandlers } from './access';
import { authHandlers } from './auth';
import { facilityHandlers } from './facilities';
import { reservationHandlers } from './reservations';

// MOCK
export type MockContext = {
  /** Parametry ze wzorca ścieżki, np. { id: "..." } dla "/facilities/:id". */
  params: Record<string, string>;
  query: Record<string, string>;
  body: unknown;
  /** Token z nagłówka Authorization (bez "Bearer "), jeśli jest. */
  token: string | null;
};

// MOCK
export type MockHandler = {
  method: HttpMethod;
  /** Wzorzec ścieżki bez /api/v1, np. "/facilities/:id/availability". */
  path: string;
  /** Zwraca treść odpowiedzi; błąd API symuluje się przez `throw new ApiError(code, message, status)`. */
  handle: (ctx: MockContext) => unknown;
};

// MOCK
const handlers: MockHandler[] = [...authHandlers, ...facilityHandlers, ...reservationHandlers, ...accessHandlers];

// MOCK
function matchPath(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/');
  const a = path.split('/');
  if (p.length !== a.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return params;
}

// MOCK
export async function mockRequest(
  method: HttpMethod,
  path: string,
  body: unknown,
  query: Record<string, string>,
  token: string | null,
): Promise<unknown> {
  const startedAt = Date.now();
  console.log(`| LOG > ${method} /api/v1${path} [MOCK]`);
  await new Promise((resolve) => setTimeout(resolve, 300)); // symulacja opóźnienia sieci
  for (const handler of handlers) {
    if (handler.method !== method) continue;
    const params = matchPath(handler.path, path);
    if (params) {
      try {
        const result = handler.handle({ params, query, body, token });
        const ms = Date.now() - startedAt;
        console.log(`| LOG < ${method} /api/v1${path} 200 [MOCK] (${ms}ms)`);
        return result;
      } catch (error) {
        const ms = Date.now() - startedAt;
        if (error instanceof ApiError) {
          console.error(`!! ${method} /api/v1${path} ${error.status ?? 'MOCK'} ${error.code} (${ms}ms)`);
        } else {
          console.error(`!! ${method} /api/v1${path} MOCK_ERROR (${ms}ms)`);
        }
        throw error;
      }
    }
  }
  const ms = Date.now() - startedAt;
  console.error(`!! ${method} /api/v1${path} MOCK_MISSING (${ms}ms)`);
  throw new ApiError('MOCK_MISSING', `Brak danych testowych dla ${method} ${path}`);
}
