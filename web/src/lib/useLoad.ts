import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/client';

// Ładuje dane z API i trzyma stan ładowania/błędu. `reload` odświeża po zmianach.
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // `deps` decydują, kiedy pobrać dane ponownie (np. zmiana wybranego obiektu).
  const run = useCallback(load, deps);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await run());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [run]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload };
}
