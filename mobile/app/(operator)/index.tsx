import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { getFacilities } from '@/api/facilities';
import type { Facility } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import {
  EmptyState,
  ErrorMessage,
  FacilityIcon,
  Loading,
  Screen,
  colors,
  errorMessage,
  fontSize,
  layout,
  radius,
  spacing,
} from '@/components/ui';
import { FACILITY_TYPE_LABELS } from '@/features/facilities/typeLabels';

// Wybór obiektu, na którym operator kontroluje wejście. Lista = obiekty szkoły operatora (schoolId z /auth/me).
// Nagłówek „Kontrola wejścia” + „Wyloguj” rysuje app/(operator)/_layout.tsx.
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
        <EmptyState
          title="Brak obiektów"
          description="Twoja szkoła nie ma jeszcze obiektów w systemie."
          actionTitle="Odśwież"
          onAction={load}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={facilities}
        keyExtractor={(f) => f.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.intro}>
            <Text style={styles.section}>WYBIERZ OBIEKT</Text>
            <Text style={styles.hint}>Na którym obiekcie kontrolujesz wejście?</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Wybierz obiekt ${item.name}`}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            onPress={() =>
              router.push({ pathname: '/(operator)/scan', params: { facilityId: item.id, facilityName: item.name } })
            }
          >
            <FacilityIcon type={item.type} tile />
            <View style={styles.texts}>
              <Text style={styles.name} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {[FACILITY_TYPE_LABELS[item.type], item.address].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.iconInactive} strokeWidth={2}>
              <Path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  intro: { gap: spacing.xs, marginBottom: spacing.sm },
  section: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.5 },
  hint: { fontSize: fontSize.body, color: colors.text },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.touchSize,
    padding: spacing.md,
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.7 },
  texts: { flex: 1, gap: 2 },
  name: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  meta: { fontSize: fontSize.sm, color: colors.textMuted },
});
