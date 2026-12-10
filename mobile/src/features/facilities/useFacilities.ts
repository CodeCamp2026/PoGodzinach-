import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getFacilities } from '@/api/facilities';
import type { Facility, FacilityType } from '@/api/types';
import { errorMessage } from '@/components/ui';

/** initial — pełne ładowanie; refresh — przeciągnięcie w dół; silent — w tle, bez wskaźnika. */
type LoadMode = 'initial' | 'refresh' | 'silent';

/**
 * Obiekty dla mapy i listy.
 * - Odpowiedź na stary filtr (wolna sieć, szybkie klikanie chipów) jest ignorowana.
 * - Po powrocie na ekran lista odświeża się po cichu; błąd cichego odświeżenia nie zasłania danych.
 */
export function useFacilities(type: FacilityType | null) {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const hasData = useRef(false);

  const load = useCallback(
    async (mode: LoadMode) => {
      const id = ++requestId.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode !== 'silent') setError(null);
      try {
        const data = await getFacilities({ type: type ?? undefined });
        if (id !== requestId.current) return;
        setFacilities(data);
        setError(null);
        hasData.current = true;
      } catch (e) {
        if (id !== requestId.current) return;
        if (mode !== 'silent' || !hasData.current) setError(errorMessage(e));
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [type],
  );

  useEffect(() => {
    load('initial');
  }, [load]);

  // Powrót na zakładkę / z innego ekranu (pierwsze wejście obsługuje efekt wyżej).
  const loadRef = useRef(load);
  loadRef.current = load;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      loadRef.current('silent');
    }, []),
  );

  return {
    facilities,
    loading,
    refreshing,
    error,
    retry: () => load('initial'),
    refresh: () => load('refresh'),
  };
}
