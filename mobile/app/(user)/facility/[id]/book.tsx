import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '@/api/client';
import { getAvailability } from '@/api/facilities';
import { createReservation, getMyReservations } from '@/api/reservations';
import type { AvailabilitySlot, Reservation } from '@/api/types';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Loading,
  Screen,
  TextField,
  colors,
  errorMessage,
  fontSize,
  radius,
  spacing,
} from '@/components/ui';
import { addDays, dayLabel, formatDuration, formatTime, startOfDay, toLocalIso } from '@/features/reservations/format';
import { buildDaySlots, isValidSelection, SLOT_MINUTES, type Slot, type SlotState } from '@/features/reservations/slots';

const DAYS_AHEAD = 14;
const REFRESH_CODES = ['SLOT_UNAVAILABLE', 'RESERVATION_CONFLICT'];

type ReservationKind = 'INDIVIDUAL' | 'GROUP';

const SLOT_COLORS: Record<SlotState | 'selected', { background: string; border: string; text: string }> = {
  free: { background: colors.successBackground, border: colors.available, text: colors.available },
  taken: { background: '#FFF3E0', border: '#EF6C00', text: '#E65100' },
  unavailable: { background: '#ECEFF1', border: '#ECEFF1', text: colors.unavailable },
  selected: { background: colors.primary, border: colors.primary, text: colors.primaryText },
};

const LEGEND: { key: keyof typeof SLOT_COLORS; label: string }[] = [
  { key: 'free', label: 'Wolne' },
  { key: 'taken', label: 'Zajęte' },
  { key: 'unavailable', label: 'Niedostępne' },
  { key: 'selected', label: 'Twój wybór' },
];

export default function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const days = useMemo(() => {
    const today = startOfDay(new Date());
    return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i));
  }, []);

  const [dayIndex, setDayIndex] = useState(0);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [myReservations, setMyReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [startIndex, setStartIndex] = useState<number | null>(null);
  const [endIndex, setEndIndex] = useState<number | null>(null);
  const [kind, setKind] = useState<ReservationKind>('INDIVIDUAL');
  const [participants, setParticipants] = useState('2');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const day = days[dayIndex];

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [slots, mine] = await Promise.all([
        getAvailability(id, toLocalIso(day), toLocalIso(addDays(day, 1))),
        getMyReservations(),
      ]);
      setAvailability(slots.slots);
      setMyReservations(mine.filter((r) => r.facilityId === id));
    } catch (e) {
      setLoadError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id, day]);

  useEffect(() => {
    clearSelection();
    load();
  }, [load]);

  const slots = useMemo(() => buildDaySlots(availability, myReservations, day), [availability, myReservations, day]);

  function clearSelection() {
    setStartIndex(null);
    setEndIndex(null);
  }

  function handleSlotPress(index: number) {
    setSubmitError(null);
    // Drugi tap kończy wybór tylko wtedy, gdy daje poprawny przedział; inaczej zaczyna wybór od nowa.
    if (startIndex !== null && endIndex === null && isValidSelection(slots, startIndex, index)) {
      setEndIndex(index);
      return;
    }
    setStartIndex(index);
    setEndIndex(null);
  }

  const selectionValid = isValidSelection(slots, startIndex, endIndex);
  const participantsCount = Number(participants);
  const participantsValid = kind === 'INDIVIDUAL' || (Number.isInteger(participantsCount) && participantsCount >= 2);
  const lastSelected = endIndex ?? startIndex;

  async function handleSubmit() {
    if (!selectionValid || !participantsValid || startIndex === null || endIndex === null) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const reservation = await createReservation({
        facilityId: id,
        type: kind,
        startsAt: toLocalIso(slots[startIndex].start),
        endsAt: toLocalIso(slots[endIndex].end),
        participantsCount: kind === 'GROUP' ? participantsCount : 1,
      });
      router.replace(`/reservations/${reservation.id}`);
    } catch (e) {
      setSubmitError(errorMessage(e));
      if (e instanceof ApiError && REFRESH_CODES.includes(e.code)) {
        clearSelection();
        load();
      }
    } finally {
      setSubmitting(false);
    }
  }

  function slotStyle(slot: Slot, index: number) {
    const inSelection = startIndex !== null && lastSelected !== null && index >= startIndex && index <= lastSelected;
    return SLOT_COLORS[inSelection ? 'selected' : slot.state];
  }

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Rezerwacja terminu' }} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
        {days.map((d, i) => {
          const label = dayLabel(d);
          const active = i === dayIndex;
          return (
            <Pressable
              key={d.toISOString()}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setDayIndex(i)}
              style={[styles.day, active && styles.dayActive]}
            >
              <Text style={[styles.dayWeekday, active && styles.dayTextActive]}>{i === 0 ? 'dziś' : label.weekday}</Text>
              <Text style={[styles.dayDate, active && styles.dayTextActive]}>{label.day}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.legend}>
        {LEGEND.map((item) => (
          <View key={item.key} style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: SLOT_COLORS[item.key].background, borderColor: SLOT_COLORS[item.key].border },
              ]}
            />
            <Text style={styles.legendText}>{item.label}</Text>
          </View>
        ))}
      </View>

      {loading ? (
        <Loading text="Ładowanie terminów…" />
      ) : loadError ? (
        <ErrorMessage message={loadError} onRetry={load} />
      ) : slots.length === 0 ? (
        <EmptyState title="Obiekt jest zamknięty w tym dniu" description="Wybierz inny dzień." />
      ) : (
        <>
          <Text style={styles.hint}>Stuknij godzinę początku, a potem ostatni półgodzinny slot. Minimum 60 minut.</Text>
          <View style={styles.grid}>
            {slots.map((slot, index) => {
              const style = slotStyle(slot, index);
              const disabled = slot.state !== 'free';
              return (
                <Pressable
                  key={slot.start.toISOString()}
                  accessibilityRole="button"
                  accessibilityState={{ disabled }}
                  disabled={disabled}
                  onPress={() => handleSlotPress(index)}
                  style={[styles.slot, { backgroundColor: style.background, borderColor: style.border }]}
                >
                  <Text style={[styles.slotText, { color: style.text }]}>{formatTime(slot.start)}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {startIndex !== null && lastSelected !== null && slots[lastSelected] && (
        <Text style={styles.summary}>
          {formatTime(slots[startIndex].start)}–{formatTime(slots[lastSelected].end)} ·{' '}
          {formatDuration((lastSelected - startIndex + 1) * SLOT_MINUTES)} · 0,00 zł
        </Text>
      )}
      {startIndex !== null && !selectionValid && (
        <Text style={styles.hint}>Wybierz ostatni slot — co najmniej 60 minut, tylko kolejne wolne sloty.</Text>
      )}

      <View style={styles.kindRow}>
        {(['INDIVIDUAL', 'GROUP'] as const).map((k) => (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityState={{ selected: kind === k }}
            onPress={() => setKind(k)}
            style={[styles.kind, kind === k && styles.kindActive]}
          >
            <Text style={[styles.kindText, kind === k && styles.kindTextActive]}>
              {k === 'INDIVIDUAL' ? 'Indywidualna' : 'Grupowa'}
            </Text>
          </Pressable>
        ))}
      </View>

      {kind === 'GROUP' && (
        <TextField
          label="Liczba uczestników (z organizatorem)"
          value={participants}
          onChangeText={setParticipants}
          keyboardType="number-pad"
          error={participantsValid ? null : 'Grupa musi mieć co najmniej 2 osoby.'}
        />
      )}

      <Text style={styles.price}>Cena: 0,00 zł</Text>

      {submitError && <ErrorMessage message={submitError} />}
      <Button
        title="Zarezerwuj"
        onPress={handleSubmit}
        loading={submitting}
        disabled={!selectionValid || !participantsValid}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  days: { gap: spacing.sm },
  day: {
    width: 56,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  dayActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayWeekday: { fontSize: fontSize.sm, color: colors.textMuted },
  dayDate: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  dayTextActive: { color: colors.primaryText },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendDot: { width: 16, height: 16, borderRadius: 4, borderWidth: 1 },
  legendText: { fontSize: fontSize.sm, color: colors.textMuted },
  hint: { fontSize: fontSize.sm, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  slot: {
    width: '22%',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
  slotText: { fontSize: fontSize.md, fontWeight: '600' },
  summary: { fontSize: fontSize.lg, fontWeight: '600', color: colors.text },
  kindRow: { flexDirection: 'row', gap: spacing.sm },
  kind: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  kindActive: { backgroundColor: colors.primary },
  kindText: { fontSize: fontSize.md, fontWeight: '600', color: colors.primary },
  kindTextActive: { color: colors.primaryText },
  price: { fontSize: fontSize.md, color: colors.text },
});
