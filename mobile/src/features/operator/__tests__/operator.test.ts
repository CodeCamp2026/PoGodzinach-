import { canUseOperatorScreen } from '../access';
import { describeOutcome } from '../messages';
import { VERIFY_PATH, verifyAccess } from '../operatorAccessService';
import { createSingleFlight } from '../singleFlight';
import type { AuthorizedFetch, VerifyRequest } from '../types';

// Dane testowe, nie odpowiedzi prawdziwego backendu.
const request: VerifyRequest = { credential: 'test-credential', method: 'QR', facilityId: 'facility-1' };
const granted = {
  granted: true,
  result: 'ACCESS_GRANTED',
  reservationId: 'r-1',
  facilityName: 'Boisko testowe',
  validUntil: '2027-01-12T17:00:00+01:00',
};
const denied = { granted: false, result: 'ACCESS_DENIED', reason: 'TOKEN_EXPIRED' };

const respond = (status: number, body: unknown): AuthorizedFetch => async () =>
  ({ ok: status < 300, status, json: async () => body }) as Response;

describe('verifyAccess', () => {
  it.each(['QR', 'NFC'] as const)('wysyła kontrakt §8.7 dla %s', async (method) => {
    const calls: [string, RequestInit][] = [];
    await verifyAccess(
      async (path, init) => {
        calls.push([path, init]);
        return respond(200, granted)(path, init);
      },
      { ...request, method },
    );
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe(VERIFY_PATH);
    expect(calls[0][1].method).toBe('POST');
    expect(JSON.parse(calls[0][1].body as string)).toEqual({ ...request, method });
  });

  it('przyznaje tylko przy 2xx i pełnej odpowiedzi', async () => {
    expect((await verifyAccess(respond(200, granted), request)).kind).toBe('granted');
    expect((await verifyAccess(respond(500, granted), request)).kind).toBe('failed');
    expect((await verifyAccess(respond(200, { granted: true }), request)).kind).toBe('failed');
    expect((await verifyAccess(respond(200, { ...granted, result: 'OK' }), request)).kind).toBe('failed');
    expect((await verifyAccess(respond(200, null), request)).kind).toBe('failed');
  });

  it.each([200, 403])('rozpoznaje odmowę przy statusie %i', async (status) => {
    expect((await verifyAccess(respond(status, denied), request)).kind).toBe('denied');
  });

  it('rozróżnia błąd uprawnień, serwera i sieci', async () => {
    expect(await verifyAccess(respond(401, { code: 'FORBIDDEN' }), request)).toEqual({ kind: 'failed', cause: 'auth' });
    expect(await verifyAccess(respond(500, {}), request)).toEqual({ kind: 'failed', cause: 'server' });
    expect(
      await verifyAccess(async () => Promise.reject(new TypeError('offline')), request),
    ).toEqual({ kind: 'failed', cause: 'network' });
  });

  it('przerywa żądanie po limicie czasu', async () => {
    const hang: AuthorizedFetch = (_path, init) =>
      new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new Error('abort'))));
    expect(await verifyAccess(hang, request, 5)).toEqual({ kind: 'failed', cause: 'network' });
  });
});

it('blokuje drugi odczyt do końca weryfikacji', async () => {
  const runOnce = createSingleFlight();
  let calls = 0;
  let finish = () => {};
  const task = () => {
    calls += 1;
    return new Promise<void>((resolve) => (finish = resolve));
  };
  const first = runOnce(task);
  await runOnce(task);
  expect(calls).toBe(1);
  finish();
  await first;
  void runOnce(task);
  expect(calls).toBe(2);
});

it('wpuszcza do widoku tylko SCHOOL_OPERATOR', () => {
  expect(canUseOperatorScreen('SCHOOL_OPERATOR')).toBe(true);
  for (const role of ['USER', 'SCHOOL_DIRECTOR', 'MOSIR_ADMIN', '']) expect(canUseOperatorScreen(role)).toBe(false);
});

it('nie pokazuje identyfikatora rezerwacji ani poświadczenia', () => {
  const text = JSON.stringify(describeOutcome({ kind: 'granted', response: granted as never }));
  expect(text).toContain('Boisko testowe');
  expect(text).not.toContain('r-1');
});
