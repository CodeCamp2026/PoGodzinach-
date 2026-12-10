import { api } from './client';
import type {
  AccessEventList,
  Challenge,
  ChallengeStatusResponse,
  CheckInRequest,
  CheckInResponse,
  CreateChallengeRequest,
  Uuid,
  VerifyRequest,
  VerifyResponse,
} from './types';

/** Operator: nowy jednorazowy kod QR (60 s). */
export function createChallenge(data: CreateChallengeRequest): Promise<Challenge> {
  return api<Challenge>('/access/challenges', { method: 'POST', body: data });
}

/** Operator: wynik własnego challenge. */
export function getChallengeStatus(challengeId: Uuid): Promise<ChallengeStatusResponse> {
  return api<ChallengeStatusResponse>(`/access/challenges/${encodeURIComponent(challengeId)}`);
}

/** Mieszkaniec: zgłoszenie po zeskanowaniu kodu operatora — decyzję podejmuje backend. */
export function checkIn(data: CheckInRequest): Promise<CheckInResponse> {
  return api<CheckInResponse>('/access/check-in', { method: 'POST', body: data });
}

/** Mieszkaniec: historia własnych wejść i wyjść, najnowsze pierwsze (backend nie filtruje po rezerwacji). */
export function getMyAccessHistory(limit = 100): Promise<AccessEventList> {
  return api<AccessEventList>('/access/my-history', { query: { limit } });
}

/** Operator: poświadczenie odczytane przez NFC. Kodów QR ten endpoint już nie obsługuje. */
export function verifyNfcAccess(data: VerifyRequest): Promise<VerifyResponse> {
  return api<VerifyResponse>('/access/verify', { method: 'POST', body: data });
}
