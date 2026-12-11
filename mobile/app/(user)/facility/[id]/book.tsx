import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';

import { ApiError } from '@/api/client';
import { getAvailability, getFacility } from '@/api/facilities';
import { createReservation } from '@/api/reservations';
import type { Facility, FacilityAvailability } from '@/api/types';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Loading,
  Screen,
  colors,
  errorMessage,
  fontSize,
  layout,
  radius,
  spacing,
} from '@/components/ui';
import {
  addDays,
  dayLabel,
  formatDuration,
  formatLongDate,
  formatTime,
  startOfDay,
  toLocalIso,
} from '@/features/reservations/format';
import { buildDaySlots, isValidSelection, SLOT_MINUTES, type SlotState } from '@/features/reservations/slots';

const DAYS_AHEAD = 14; // dwa wiersze po 7 dni
const MIN_GROUP = 2;

type ReservationKind = 'INDIVIDUAL' | 'GROUP';
type SlotLook = SlotState | 'selected';

// Wygląd slotów wg mobile/design/README.md (Rezerwacja).
const SLOT_LOOK: Record<SlotLook, { box: ViewStyle; text: TextStyle }> = {
  free: {
    box: { backgroundColor: colors.greenSoft, borderColor: colors.green, borderStyle: 'solid' },
    text: { color: colors.greenInk },
  },
  selected: {
    box: { backgroundColor: colors.green, borderColor: colors.green, borderStyle: 'solid' },
    text: { color: colors.text },
  },
  taken: {
    box: { backgroundColor: colors.grayBadge, borderColor: colors.grayBadge, borderStyle: 'solid' },
    text: { color: colors.textMuted, textDecorationLine: 'line-through' },
  },
  unavailable: {
    box: { backgroundColor: colors.slotUnavailable, borderColor: colors.borderStrong, borderStyle: 'dashed' },
    text: { color: colors.textMuted },
  },
};

const LOOK_LABELS: Record<SlotLook, string> = {
  free: 'Wolne',
  selected: 'Wybrane',
  taken: 'Zajęte',
  unavailable: 'Niedostępne',
};

const LEGEND: SlotLook[] = ['free', 'selected', 'taken', 'unavailable'];

export default function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const days = useMemo(() => {
    const today = startOfDay(new Date());
    return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i));
  }, []);

  const [facility, setFacility] = useState<Facility | null>(null);
  const [dayIndex, setDayIndex] = useState(0);
  const [availability, setAvailability] = useState<FacilityAvailability>({ slots: [], busy: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [startIndex, setStartIndex] = useState<number | null>(null);
  const [endIndex, setEndIndex] = useState<number | null>(null);
  const [kind, setKind] = useState<ReservationKind>('INDIVIDUAL');
  const [participants, setParticipants] = useState(MIN_GROUP);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const day = days[dayIndex];
  // Szybkie przełączanie dni: tylko najnowsza odpowiedź może ustawić siatkę.
  const requestId = useRef(0);
  // Blokada podwójnego „Zarezerwuj” zanim stan `submitting` zdąży się wyrenderować.
  const submittingRef = useRef(false);

  // Nazwa i pojemność obiektu tylko do nagłówka i limitu licznika — błąd nie blokuje rezerwacji.
  useEffect(() => {
    getFacility(id)
      .then(setFacility)
      .catch(() => setFacility(null));
  }, [id]);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setLoadError(null);
    try {
      const result = await getAvailability(id, toLocalIso(day), toLocalIso(addDays(day, 1)));
      if (current === requestId.current) setAvailability(result);
    } catch (e) {
      if (current === requestId.current) setLoadError(errorMessage(e));
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [id, day]);

  useEffect(() => {
    clearSelection();
    setAvailability({ slots: [], busy: [] });
    load();
  }, [load]);

  const slots = useMemo(
    () => buildDaySlots(availability.slots, availability.busy, day),
    [availability, day],
  );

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

  const maxParticipants = facility?.capacity ?? null;
  const selectionValid = isValidSelection(slots, startIndex, endIndex);
  const lastSelected = endIndex ?? startIndex;

  async function handleSubmit() {
    if (submittingRef.current || !selectionValid || startIndex === null || endIndex === null) return;
    // Siatka liczy „teraz” przy załadowaniu — termin mógł się w międzyczasie rozpocząć.
    if (slots[startIndex].start <= new Date()) {
      setSubmitError('Ten termin już się rozpoczął. Wybierz inny.');
      clearSelection();
      load();
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const reservation = await createReservation({
        facilityId: id,
        type: kind,
        startsAt: toLocalIso(slots[startIndex].start),
        endsAt: toLocalIso(slots[endIndex].end),
        participantsCount: kind === 'GROUP' ? participants : 1,
      });
      // Zamykamy obiekt i formularz, potem pokazujemy rezerwację — „wstecz” wraca do zakładek, nie do formularza.
      router.dismissAll();
      router.push(`/reservations/${reservation.id}`);
    } catch (e) {
      setSubmitError(errorMessage(e));
      // 409 = termin zajęty albo niedostępny (backend zwraca INVALID_STATE) — odświeżamy siatkę.
      if (e instanceof ApiError && e.status === 409) {
        clearSelection();
        load();
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function slotLook(state: SlotState, index: number): SlotLook {
    const selected = startIndex !== null && lastSelected !== null && index >= startIndex && index <= lastSelected;
    return selected ? 'selected' : state;
  }

  const summary =
    startIndex !== null && lastSelected !== null && slots[lastSelected]
      ? `${formatTime(slots[startIndex].start)}–${formatTime(slots[lastSelected].end)} · ${formatDuration(
          (lastSelected - startIndex + 1) * SLOT_MINUTES,
        )}`
      : 'Wybierz początek i koniec (min. 60 min)';

  return (
    <Screen scroll contentStyle={styles.content}>
      <Stack.Screen options={{ title: facility ? `Rezerwacja · ${facility.name}` : 'Rezerwacja' }} />

      <View style={styles.days}>
        {days.map((d, i) => {
          const label = dayLabel(d);
          const active = i === dayIndex;
          return (
            <View key={d.toISOString()} style={styles.dayCell}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={formatLongDate(d)}
                accessibilityState={{ selected: active }}
                onPress={() => setDayIndex(i)}
                style={[styles.day, active && styles.dayActive]}
              >
                <Text style={styles.dayName}>{label.weekday}</Text>
                <Text style={styles.dayNum}>{label.day}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text style={styles.dayTitle}>{formatLongDate(day)}</Text>
        {loading ? (
          <Loading text="Ładowanie terminów…" />
        ) : loadError ? (
          <ErrorMessage message={loadError} onRetry={load} />
        ) : slots.length === 0 ? (
          <EmptyState title="Obiekt jest zamknięty w tym dniu" description="Wybierz inny dzień." />
        ) : (
          <View style={styles.grid}>
            {slots.map((slot, index) => {
              const lookName = slotLook(slot.state, index);
              const look = SLOT_LOOK[lookName];
              const disabled = slot.state !== 'free';
              return (
                <View key={slot.start.toISOString()} style={styles.cell}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${formatTime(slot.start)}, ${LOOK_LABELS[lookName]}`}
                    accessibilityState={{ disabled }}
                    disabled={disabled}
                    onPress={() => handleSlotPress(index)}
                    style={[styles.slot, look.box]}
                  >
                    <Text style={[styles.slotText, look.text]}>{formatTime(slot.start)}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
        <View style={styles.legend}>
          {LEGEND.map((look) => (
            <View key={look} style={styles.legendItem}>
              <View style={[styles.swatch, SLOT_LOOK[look].box]} />
              <Text style={styles.legendText}>{LOOK_LABELS[look]}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.segment}>
        {(['INDIVIDUAL', 'GROUP'] as const).map((k) => {
          const active = kind === k;
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setKind(k)}
              style={[styles.segmentItem, active && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {k === 'INDIVIDUAL' ? 'Indywidualna' : 'Grupowa'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {kind === 'GROUP' && (
        <View style={styles.counterRow}>
          <Text style={styles.counterLabel}>Liczba uczestników</Text>
          <View style={styles.counter}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mniej"
              disabled={participants <= MIN_GROUP}
              onPress={() => setParticipants((n) => Math.max(MIN_GROUP, n - 1))}
              style={[styles.counterButton, participants <= MIN_GROUP && styles.dimmed]}
            >
              <Text style={styles.counterSign}>−</Text>
            </Pressable>
            <Text style={styles.counterValue}>{participants}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Więcej"
              disabled={maxParticipants !== null && participants >= maxParticipants}
              onPress={() => setParticipants((n) => (maxParticipants !== null ? Math.min(maxParticipants, n + 1) : n + 1))}
              style={[styles.counterButton, maxParticipants !== null && participants >= maxParticipants && styles.dimmed]}
            >
              <Text style={styles.counterSign}>+</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.footer}>
        {submitError && <ErrorMessage message={submitError} />}
        <View style={styles.summaryRow}>
          <Text style={[styles.summary, !selectionValid && styles.summaryHint]}>{summary}</Text>
          <Text style={styles.price}>0,00 zł</Text>
        </View>
        <Button title="Zarezerwuj" onPress={handleSubmit} loading={submitting} disabled={!selectionValid} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1 },
  // 7 kolumn (dwa tygodnie = dwa wiersze); odstęp przez padding komórki.
  days: { flexDirection: 'row', flexWrap: 'wrap', margin: -spacing.xs / 2 },
  dayCell: { width: `${100 / 7}%`, padding: spacing.xs / 2 },
  day: {
    height: layout.touchSize + spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayActive: { backgroundColor: colors.green, borderColor: colors.green },
  dayName: { fontSize: fontSize.xs, fontWeight: '600', color: colors.text },
  dayNum: { fontSize: fontSize.subtitle, fontWeight: '700', color: colors.text },
  section: { gap: spacing.sm },
  dayTitle: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
  // 4 kolumny slotów.
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  cell: { width: '25%', padding: spacing.xs },
  slot: {
    height: layout.touchSize,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotText: { fontSize: fontSize.body, fontWeight: '600' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  swatch: { width: fontSize.xs, height: fontSize.xs, borderRadius: spacing.xs, borderWidth: 1 },
  legendText: { fontSize: fontSize.xs, color: colors.textMuted },
  segment: {
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  segmentItem: {
    flex: 1,
    height: layout.touchSize - spacing.xs,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  segmentText: { fontSize: fontSize.body, fontWeight: '600', color: colors.textMuted },
  segmentTextActive: { fontWeight: '700', color: colors.text },
  counterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counterLabel: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  counter: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  counterButton: {
    width: layout.touchSize,
    height: layout.touchSize,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterSign: { fontSize: fontSize.lg, color: colors.text },
  counterValue: {
    minWidth: spacing.lg,
    textAlign: 'center',
    fontSize: fontSize.subtitle,
    fontWeight: '700',
    color: colors.text,
  },
  dimmed: { opacity: 0.4 },
  footer: { marginTop: 'auto', gap: spacing.sm },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
  summary: { flexShrink: 1, fontSize: fontSize.body, color: colors.text },
  summaryHint: { color: colors.textMuted },
  price: { fontSize: fontSize.subtitle, fontWeight: '700', color: colors.greenInk },
});
