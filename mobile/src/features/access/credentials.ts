// Poświadczenie rezerwacji musi przetrwać od wejścia do wyjścia: nowe wydanie
// unieważnia stare i zeruje wejście, więc backend odrzuciłby wyjście.
// Trzymamy je szyfrowane (SecureStore), tylko do końca ważności i do wylogowania.
import * as SecureStore from 'expo-secure-store';

import { issueAccessToken } from '@/api/reservations';
import type { Uuid } from '@/api/types';

const KEY = 'access_credentials';

type Entry = { credential: string; validUntil: string };
/** Klucz: `<userId>:<reservationId>`. */
type Store = Record<string, Entry>;

async function read(): Promise<Store> {
  try {
    const store = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? '{}') as Store;
    const now = Date.now();
    return Object.fromEntries(Object.entries(store).filter(([, e]) => Date.parse(e.validUntil) > now));
  } catch {
    return {};
  }
}

const write = (store: Store) => SecureStore.setItemAsync(KEY, JSON.stringify(store));

/** Zapisane poświadczenie albo nowo wydane, gdy go nie ma. */
export async function getCredential(userId: Uuid, reservationId: Uuid): Promise<string> {
  const store = await read();
  const key = `${userId}:${reservationId}`;
  if (store[key]) return store[key].credential;

  const { credential, validUntil } = await issueAccessToken(reservationId);
  await write({ ...store, [key]: { credential, validUntil } });
  return credential;
}

export async function forgetCredential(userId: Uuid, reservationId: Uuid): Promise<void> {
  const store = await read();
  delete store[`${userId}:${reservationId}`];
  await write(store);
}

export const forgetAllCredentials = () => SecureStore.deleteItemAsync(KEY);
