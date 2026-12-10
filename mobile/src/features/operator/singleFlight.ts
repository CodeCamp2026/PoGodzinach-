/**
 * Przepuszcza jedno zadanie naraz. Aparat zgłasza ten sam kod wiele razy,
 * zanim React zdąży zmienić stan, więc blokada musi być synchroniczna.
 */
export function createSingleFlight() {
  let busy = false;
  return async <T>(task: () => Promise<T>): Promise<T | undefined> => {
    if (busy) return undefined;
    busy = true;
    try {
      return await task();
    } finally {
      busy = false;
    }
  };
}
