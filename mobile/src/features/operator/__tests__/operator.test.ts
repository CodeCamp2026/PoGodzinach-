import { canUseOperatorScreen } from '../access';
import { GRACE_MS, POLL_MS, TTL_MS, startChallengeSession, type SessionState } from '../challengeSession';
import { describeResult } from '../messages';
import { CHALLENGES_PATH, createChallenge, getChallengeStatus } from '../operatorAccessService';
import type { AuthorizedFetch } from '../types';

// Dane testowe, nie odpowiedzi prawdziwego backendu.
const request = { facilityId: 'facility-1', direction: 'ENTRY' } as const;

const json = (status: number, body: unknown) =>
  ({ ok: status < 300, status, json: async () => body }) as Response;

/** Atrapa backendu: kolejne challenge to c1, c2…; `status` decyduje test. */
function fakeBackend(status: (id: string) => Response | Promise<Response>) {
  const calls: { path: string; init: RequestInit }[] = [];
  let created = 0;
  const fetch: AuthorizedFetch = async (path, init) => {
    calls.push({ path, init });
    if (init.method === 'POST') {
      created += 1;
      return json(201, { challengeId: `c${created}`, code: `code${created}`, expiresAt: '2027-01-12T17:00:00Z' });
    }
    return status(path.split('/').pop() as string);
  };
  return { fetch, calls, created: () => created };
}

const statusOf = (value: string) => (id: string) => json(200, { challengeId: id, status: value });

function start(fetch: AuthorizedFetch) {
  const states: SessionState[] = [];
  const stop = startChallengeSession(fetch, request, (state) => states.push(state));
  return { states, stop, last: () => states[states.length - 1] };
}

const advance = (ms: number) => jest.advanceTimersByTimeAsync(ms);

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('wysyła kontrakt §8.7 i pokazuje payload z prefiksem', async () => {
  const backend = fakeBackend(statusOf('PENDING'));
  const session = start(backend.fetch);
  await advance(POLL_MS);
  expect(backend.calls[0].path).toBe(CHALLENGES_PATH);
  expect(JSON.parse(backend.calls[0].init.body as string)).toEqual(request);
  expect(backend.calls[1].path).toBe(`${CHALLENGES_PATH}/c1`);
  expect(session.last()).toEqual({ name: 'showing', payload: 'pgd-access:v1:code1', secondsLeft: 59, offline: false });
  session.stop();
});

it.each(['GRANTED', 'DENIED'] as const)('kończy odpytywanie po %s', async (decision) => {
  const backend = fakeBackend(statusOf(decision));
  const session = start(backend.fetch);
  await advance(POLL_MS * 5);
  expect(session.last()).toEqual({ name: 'decided', decision });
  expect(backend.calls).toHaveLength(2);
});

it('po EXPIRED wydaje nowy kod', async () => {
  const backend = fakeBackend((id) => statusOf(id === 'c1' ? 'EXPIRED' : 'PENDING')(id));
  const session = start(backend.fetch);
  await advance(POLL_MS);
  expect(backend.created()).toBe(2);
  expect(session.last()).toMatchObject({ name: 'showing', payload: 'pgd-access:v1:code2' });
  session.stop();
});

it('po 60 s chowa kod i czeka na status z backendu zamiast zgadywać', async () => {
  const backend = fakeBackend(statusOf('PENDING'));
  const session = start(backend.fetch);
  await advance(TTL_MS + POLL_MS);
  expect(session.last()).toEqual({ name: 'checking' });
  expect(backend.created()).toBe(1);
  await advance(GRACE_MS);
  expect(session.last()).toEqual({ name: 'failed', cause: 'server' });
  expect(backend.created()).toBe(1);
});

it('przetrwa chwilowy brak sieci, a po dłuższym zgłasza wynik nieznany', async () => {
  let online = false;
  const backend = fakeBackend((id) =>
    online ? statusOf('GRANTED')(id) : Promise.reject(new TypeError('offline')),
  );
  const session = start(backend.fetch);
  await advance(POLL_MS);
  expect(session.last()).toMatchObject({ name: 'showing', offline: true });
  online = true;
  await advance(POLL_MS);
  expect(session.last()).toEqual({ name: 'decided', decision: 'GRANTED' });

  online = false;
  const lost = start(backend.fetch);
  await advance(TTL_MS + GRACE_MS + POLL_MS);
  expect(lost.last()).toEqual({ name: 'failed', cause: 'network' });
});

it.each([401, 403])('przerywa przy %i', async (code) => {
  const session = start(fakeBackend(() => json(code, { code: 'FORBIDDEN' })).fetch);
  await advance(POLL_MS);
  expect(session.last()).toEqual({ name: 'failed', cause: 'auth' });
});

it('po zatrzymaniu nie odpytuje i nie zmienia stanu', async () => {
  const backend = fakeBackend(statusOf('GRANTED'));
  const session = start(backend.fetch);
  await advance(0);
  session.stop();
  const count = session.states.length;
  await advance(TTL_MS);
  expect(session.states).toHaveLength(count);
  expect(backend.calls).toHaveLength(1);
});

it('niepełne lub obce odpowiedzi nie są wynikiem', async () => {
  const reply = (status: number, body: unknown): AuthorizedFetch => async () => json(status, body);
  const server = { ok: false, cause: 'server' };
  expect(await createChallenge(reply(201, { challengeId: 'c1' }), request)).toEqual(server);
  expect(await createChallenge(reply(500, {}), request)).toEqual(server);
  expect(await getChallengeStatus(reply(200, { challengeId: 'inny', status: 'GRANTED' }), 'c1')).toEqual(server);
  expect(await getChallengeStatus(reply(200, { challengeId: 'c1', status: 'OK' }), 'c1')).toEqual(server);
  expect(await getChallengeStatus(reply(404, {}), 'c1')).toEqual(server);
});

it('wpuszcza do widoku tylko SCHOOL_OPERATOR', () => {
  expect(canUseOperatorScreen('SCHOOL_OPERATOR')).toBe(true);
  for (const role of ['USER', 'SCHOOL_DIRECTOR', 'MOSIR_ADMIN', '']) expect(canUseOperatorScreen(role)).toBe(false);
});

it('opisuje wynik bez danych o osobie', () => {
  expect(describeResult({ name: 'decided', decision: 'GRANTED' })).toEqual({ kind: 'granted', title: 'Dostęp przyznany' });
  expect(describeResult({ name: 'decided', decision: 'DENIED' })).toEqual({ kind: 'denied', title: 'Dostęp odrzucony' });
});
