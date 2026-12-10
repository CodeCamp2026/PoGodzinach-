// MOCK — kontrola wejścia bez backendu. Stan w pamięci jednego urządzenia, więc
// operator i mieszkaniec na dwóch telefonach się nie widzą: niezgłoszony kod
// operatora dostaje po 5 s status GRANTED, żeby dało się zobaczyć wynik.
import { ApiError } from '../api/errors';
import type {
  Challenge,
  ChallengeStatusResponse,
  CheckInRequest,
  CheckInResponse,
  VerifyRequest,
  VerifyResponse,
} from '../api/types';
import type { MockHandler } from './index';
import { issuedCredentials } from './reservations';

// MOCK
const challenges = new Map<string, { createdAt: number }>();
let challengeCount = 0;

// MOCK — pierwszy użytek = wejście, drugi = wyjście.
const useCount = new Map<string, number>();

// MOCK
function validUntil(): string {
  return new Date(Date.now() + 60 * 60 * 1000).toISOString();
}

// MOCK
export const accessHandlers: MockHandler[] = [
  {
    method: 'POST',
    path: '/access/challenges',
    handle: (): Challenge => {
      challengeCount += 1;
      const challengeId = `mock-challenge-${challengeCount}`;
      challenges.set(challengeId, { createdAt: Date.now() });
      return {
        challengeId,
        code: `mock-code-${challengeCount}`,
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      };
    },
  },
  {
    method: 'GET',
    path: '/access/challenges/:id',
    handle: ({ params }): ChallengeStatusResponse => {
      const challenge = challenges.get(params.id);
      if (!challenge) throw new ApiError('CHALLENGE_NOT_FOUND', 'Challenge nie istnieje', 404);
      const status = Date.now() - challenge.createdAt >= 5000 ? 'GRANTED' : 'PENDING';
      return { challengeId: params.id, status };
    },
  },
  {
    method: 'POST',
    path: '/access/check-in',
    handle: ({ body }): CheckInResponse => {
      const { credential } = body as CheckInRequest;
      const uses = (useCount.get(credential) ?? 0) + 1;
      useCount.set(credential, uses);
      if (!issuedCredentials.has(credential) || uses > 2) {
        return { granted: false, result: 'ACCESS_DENIED', reason: uses > 2 ? 'DIRECTION_MISMATCH' : 'TOKEN_INVALID' };
      }
      return { granted: true, result: 'ACCESS_GRANTED', facilityName: 'Obiekt testowy', validUntil: validUntil() };
    },
  },
  {
    method: 'POST',
    path: '/access/verify',
    handle: ({ body }): VerifyResponse => {
      const { credential } = body as VerifyRequest;
      const uses = (useCount.get(credential) ?? 0) + 1;
      useCount.set(credential, uses);
      if (uses > 2) return { granted: false, result: 'ACCESS_DENIED', reason: 'TOKEN_ALREADY_USED' };
      return {
        granted: true,
        result: 'ACCESS_GRANTED',
        direction: uses === 1 ? 'ENTRY' : 'EXIT',
        facilityName: 'Obiekt testowy',
        validUntil: validUntil(),
      };
    },
  },
];
