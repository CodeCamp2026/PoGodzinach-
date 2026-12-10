import { api } from './client';
import type { VerifyRequest, VerifyResponse } from './types';

/** Weryfikacja credentialu z kodu QR — decyzję podejmuje backend. */
export function verifyAccess(data: VerifyRequest): Promise<VerifyResponse> {
  return api<VerifyResponse>('/access/verify', { method: 'POST', body: data });
}
