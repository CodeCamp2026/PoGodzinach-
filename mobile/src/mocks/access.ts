// MOCK — weryfikacja wejścia bez backendu (MOBILE-4).
// Credentiale testowe:
//   "demo-ok"      → 1. skan WEJŚCIE, 2. skan WYJŚCIE, kolejne → odmowa TOKEN_ALREADY_USED
//   "demo-expired" → odmowa TOKEN_EXPIRED
//   credential wydany przez mock POST /reservations/:id/access-token → jak "demo-ok"
//   inny           → odmowa ACCESS_DENIED
// Stan skanów trzymany w pamięci (resetuje się po przeładowaniu aplikacji).
import type { VerifyRequest, VerifyResponse } from '../api/types';
import type { MockHandler } from './index';
import { issuedCredentials } from './reservations';

// MOCK
const scanCount = new Map<string, number>();

// MOCK
function denied(reason: string): VerifyResponse {
  return { granted: false, result: 'ACCESS_DENIED', direction: 'ENTRY', reason };
}

// MOCK
function verify({ credential }: VerifyRequest): VerifyResponse {
  if (credential === 'demo-expired') return denied('TOKEN_EXPIRED');
  const isDemo = credential === 'demo-ok';
  if (!isDemo && !issuedCredentials.has(credential)) return denied('ACCESS_DENIED');

  const count = (scanCount.get(credential) ?? 0) + 1;
  scanCount.set(credential, count);
  if (count > 2) return denied('TOKEN_ALREADY_USED');

  const validUntil = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  return {
    granted: true,
    result: 'ACCESS_GRANTED',
    direction: count === 1 ? 'ENTRY' : 'EXIT',
    reservationId: '00000000-0000-0000-0000-0000000000r1',
    facilityName: isDemo ? 'Boisko Orlik (test)' : undefined,
    validUntil,
  };
}

// MOCK
export const accessHandlers: MockHandler[] = [
  { method: 'POST', path: '/access/verify', handle: ({ body }) => verify(body as VerifyRequest) },
];
