import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';

import { getFacilities } from '@/api/facilities';
import type { Facility } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { EmptyState, ErrorMessage, Loading, Screen, colors, errorMessage, fontSize, radius, spacing } from '@/components/ui';

// Wybór obiektu, na którym operator kontroluje wejście. Lista = obiekty szkoły operatora (schoolId z /auth/me).
export default function OperatorFacilityPicker() {
  const { user, logout } = useAuth();
  const schoolId = user?.schoolId ?? null;
  const [facilities, setFacilities] = useState<Facility[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!schoolId) return;
    setError(null);
    setFacilities(null);
    try {
      setFacilities(await getFacilities({ schoolId }));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [schoolId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!schoolId) {
    return (
      <Screen>
        <EmptyState
          title="Konto nie jest przypisane do szkoły"
          description="Poproś dyrektora szkoły o dodanie Cię jako operatora wejścia."
          actionTitle="Wyloguj"
          onAction={logout}
        />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen>
        <ErrorMessage message={error} onRetry={load} />
      </Screen>
    );
  }

  if (!facilities) return <Loading text="Wczytywanie obiektów…" />;

  if (facilities.length === 0) {
    return (
      <Screen>
        <EmptyState title="Brak obiektów" description="Twoja szkoła nie ma jeszcze obiektów w systemie." actionTitle="Odśwież" onAction={load} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={styles.header}>Wybierz obiekt, na którym kontrolujesz wejście:</Text>
      <FlatList
        data={facilities}
        keyExtractor={(f) => f.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            onPress={() =>
              router.push({ pathname: '/(operator)/scan', params: { facilityId: item.id, facilityName: item.name } })
            }
          >
            <Text style={styles.name}>{item.name}</Text>
            {item.address && <Text style={styles.address}>{item.address}</Text>}
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { fontSize: fontSize.md, color: colors.textMuted },
  list: { gap: spacing.sm },
  item: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  pressed: { opacity: 0.6 },
  name: { fontSize: fontSize.lg, fontWeight: '600', color: colors.text },
  address: { fontSize: fontSize.sm, color: colors.textMuted },
});
