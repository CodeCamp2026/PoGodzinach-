import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { ApiError } from '@/api/client';
import { getAvailability, getFacility } from '@/api/facilities';
import { createReservation } from '@/api/reservations';
import type { Facility, FacilityAvailability, Reservation } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Header,
  Loading,
  colors,
  errorMessage,
  fontSize,
  layout,
  radius,
  spacing,
} from '@/components/ui';
import {
  Card,
  CheckoutFooter,
  Checkbox,
  checkoutText,
  Divider,
  FreeBadge,
  Notice,
  PayLogo,
  RadioCard,
  Row,
  SectionTitle,
  StepBar,
  Stepper,
} from '@/features/checkout/ui';
import { ticketNumber } from '@/features/checkout/ticket';
import { facilityTypeLabel } from '@/features/facilities/typeLabels';
import {
  addDays,
  dayLabel,
  formatDuration,
  formatLongDate,
  formatRange,
  formatTime,
  startOfDay,
  toLocalIso,
} from '@/features/reservations/format';
import { buildDaySlots, isValidSelection, SLOT_MINUTES, type SlotState } from '@/features/reservations/slots';

const DAYS_AHEAD = 14; // dwa wiersze po 7 dni
const MIN_GROUP = 2;
const PRICE = '0,00 zł';
/** Ekran „Potwierdzamy…” widoczny min. tyle ms — bez mignięcia przy szybkim API. */
const MIN_PROCESSING_MS = 700;

// Kroki 1–5 z paskiem postępu, 6 = przetwarzanie, 7 = gotowe.
type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7;
const STEP_TITLES: Record<number, string> = { 2: 'Wybierz termin', 3: 'Podsumowanie', 4: 'Twoje dane', 5: 'Płatność' };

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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const days = useMemo(() => {
    const today = startOfDay(new Date());
    return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i));
  }, []);

  const [step, setStep] = useState<Step>(1);
  const [facility, setFacility] = useState<Facility | null>(null);
  const [kind, setKind] = useState<ReservationKind>('INDIVIDUAL');
  const [participants, setParticipants] = useState(MIN_GROUP);

  const [dayIndex, setDayIndex] = useState(0);
  const [availability, setAvailability] = useState<FacilityAvailability>({ slots: [], busy: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [startIndex, setStartIndex] = useState<number | null>(null);
  const [endIndex, setEndIndex] = useState<number | null>(null);

  const [consent, setConsent] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [created, setCreated] = useState<Reservation | null>(null);

  const day = days[dayIndex];
  // Szybkie przełączanie dni: tylko najnowsza odpowiedź może ustawić siatkę.
  const requestId = useRef(0);
  // Blokada podwójnego potwierdzenia zanim stan zdąży się wyrenderować.
  const submittingRef = useRef(false);

  // Dane obiektu do karty i limitu grupy — błąd nie blokuje rezerwacji.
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

  // Terminy ładowane od razu (także na kroku 1), żeby krok 2 otwierał się bez czekania.
  useEffect(() => {
    clearSelection();
    setAvailability({ slots: [], busy: [] });
    load();
  }, [load]);

  const slots = useMemo(() => buildDaySlots(availability.slots, availability.busy, day), [availability, day]);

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

  const maxParticipants = facility?.capacity && facility.capacity > 0 ? facility.capacity : null;
  const people = kind === 'GROUP' ? participants : 1;
  const selectionValid = isValidSelection(slots, startIndex, endIndex);
  const lastSelected = endIndex ?? startIndex;
  const range =
    startIndex !== null && lastSelected !== null && slots[lastSelected]
      ? { start: slots[startIndex].start, end: slots[lastSelected].end, minutes: (lastSelected - startIndex + 1) * SLOT_MINUTES }
      : null;
  const rangeText = range ? `${formatTime(range.start)}–${formatTime(range.end)}` : null;
  const kindText = kind === 'GROUP' ? `Grupa · ${participants} os.` : 'Wstęp indywidualny · 1 os.';

  // ---------- nawigacja między krokami ----------

  const finish = useCallback((to: 'ticket' | 'list') => {
    router.dismissAll();
    if (to === 'ticket' && created) router.push(`/reservations/${created.id}`);
    else router.navigate('/list');
  }, [created]);

  const goBack = useCallback(() => {
    if (step === 6) return; // trwa potwierdzanie
    if (step === 7) return finish('list');
    if (step > 1) {
      setSubmitError(null);
      setStep((s) => (s - 1) as Step);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/map');
  }, [step, finish]);

  // Systemowe „wstecz” na Androidzie cofa o krok zamiast zamykać cały formularz.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (step === 1) return false;
        goBack();
        return true;
      });
      return () => sub.remove();
    }, [step, goBack]),
  );

  async function confirm() {
    if (submittingRef.current || !selectionValid || startIndex === null || endIndex === null) return;
    // Siatka liczy „teraz” przy załadowaniu — termin mógł się w międzyczasie rozpocząć.
    if (slots[startIndex].start <= new Date()) {
      setSubmitError('Ten termin już się rozpoczął. Wybierz inny.');
      clearSelection();
      load();
      setStep(2);
      return;
    }
    submittingRef.current = true;
    setSubmitError(null);
    setStep(6);
    const startedAt = Date.now();
    try {
      const reservation = await createReservation({
        facilityId: id,
        type: kind,
        startsAt: toLocalIso(slots[startIndex].start),
        endsAt: toLocalIso(slots[endIndex].end),
        participantsCount: people,
      });
      await sleep(Math.max(0, MIN_PROCESSING_MS - (Date.now() - startedAt)));
      setCreated(reservation);
      setStep(7);
    } catch (e) {
      setSubmitError(errorMessage(e));
      // 409 = termin zajęty albo niedostępny — wracamy do wyboru terminu z odświeżoną siatką.
      if (e instanceof ApiError && e.status === 409) {
        clearSelection();
        load();
        setStep(2);
      } else {
        setStep(5);
      }
    } finally {
      submittingRef.current = false;
    }
  }

  // ---------- widoki ----------

  const withHeader = step <= 5;
  const title = step === 1 ? (facility?.name ?? 'Rezerwacja') : (STEP_TITLES[step] ?? 'Rezerwacja');

  return (
    <SafeAreaView style={styles.safe} edges={withHeader ? ['bottom', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
      <Stack.Screen
        options={{
          title,
          headerShown: withHeader,
          gestureEnabled: step === 1,
          header: () => <Header title={title} onBack={goBack} />,
        }}
      />

      {step === 6 && <Processing />}
      {step === 7 && created && (
        <Success
          reservation={created}
          facilityName={facility?.name ?? created.facilityName ?? 'Obiekt sportowy'}
          people={people}
          onTicket={() => finish('ticket')}
          onList={() => finish('list')}
        />
      )}

      {withHeader && (
        <>
          <StepBar step={step} />
          {/* key = krok: każdy krok zaczyna się od góry. */}
          <ScrollView key={step} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {submitError && <Notice tone="danger">{submitError}</Notice>}

            {step === 1 && (
              <>
                <Card>
                  <Text style={checkoutText.type}>{facility ? facilityTypeLabel(facility.type) : 'Obiekt sportowy'}</Text>
                  <Text style={checkoutText.name}>{facility?.name ?? '…'}</Text>
                  {facility?.address ? <Text style={checkoutText.muted}>{facility.address}</Text> : null}
                </Card>

                <SectionTitle>Rodzaj wejścia</SectionTitle>
                <RadioCard selected={kind === 'INDIVIDUAL'} onPress={() => setKind('INDIVIDUAL')}>
                  <View style={styles.between}>
                    <Text style={checkoutText.name}>Wstęp indywidualny</Text>
                    <Text style={checkoutText.price}>{PRICE}</Text>
                  </View>
                  <View style={styles.between}>
                    <Text style={checkoutText.muted}>1 osoba</Text>
                    <FreeBadge />
                  </View>
                </RadioCard>
                <RadioCard selected={kind === 'GROUP'} onPress={() => setKind('GROUP')}>
                  <View style={styles.between}>
                    <Text style={checkoutText.name}>Grupa</Text>
                    <Text style={checkoutText.price}>{PRICE}</Text>
                  </View>
                  <Text style={checkoutText.muted}>Klasa, drużyna lub grupa zorganizowana</Text>
                  {kind === 'GROUP' && (
                    <View style={[styles.between, styles.spaced]}>
                      <Text style={styles.label}>
                        Liczba osób{maxParticipants !== null ? ` (maks. ${maxParticipants})` : ''}
                      </Text>
                      <Stepper value={participants} min={MIN_GROUP} max={maxParticipants} onChange={setParticipants} />
                    </View>
                  )}
                </RadioCard>
              </>
            )}

            {step === 2 && (
              <>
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

                <SectionTitle>{`Dostępne godziny · ${formatLongDate(day)}`}</SectionTitle>
                {loading ? (
                  <Loading text="Ładowanie terminów…" />
                ) : loadError ? (
                  <ErrorMessage message={loadError} onRetry={load} />
                ) : slots.length === 0 ? (
                  <EmptyState title="Obiekt jest zamknięty w tym dniu" description="Wybierz inny dzień." />
                ) : (
                  <View style={styles.grid}>
                    {slots.map((slot, index) => {
                      const selected = startIndex !== null && lastSelected !== null && index >= startIndex && index <= lastSelected;
                      const lookName: SlotLook = selected ? 'selected' : slot.state;
                      const look = SLOT_LOOK[lookName];
                      const disabled = slot.state !== 'free';
                      return (
                        <View key={slot.start.toISOString()} style={styles.cell}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${formatTime(slot.start)}, ${LOOK_LABELS[lookName]}`}
                            accessibilityState={{ disabled, selected }}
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
                <Notice>
                  {selectionValid && range
                    ? `Wybrano ${rangeText} · ${formatDuration(range.minutes)}. Przyjdź kilka minut wcześniej.`
                    : startIndex !== null
                      ? 'Teraz wybierz godzinę zakończenia (min. 60 min).'
                      : 'Wybierz godzinę rozpoczęcia, potem zakończenia (min. 60 min).'}
                </Notice>
              </>
            )}

            {step === 3 && range && (
              <>
                <Card>
                  <View style={styles.between}>
                    <Text style={[checkoutText.name, styles.shrink]}>{facility?.name ?? 'Obiekt sportowy'}</Text>
                    <Pressable accessibilityRole="button" onPress={() => setStep(1)} hitSlop={8}>
                      <Text style={styles.link}>Zmień</Text>
                    </Pressable>
                  </View>
                  <Text style={checkoutText.muted}>{kindText}</Text>
                  <Text style={checkoutText.muted}>
                    {formatLongDate(day)} · {rangeText}
                  </Text>
                  <View style={[styles.between, styles.spaced]}>
                    <FreeBadge />
                    <Text style={checkoutText.price}>{PRICE}</Text>
                  </View>
                </Card>
                <Card style={styles.gapCard}>
                  <Row label="Wartość rezerwacji" value={PRICE} />
                  <Row label="Opłata serwisowa" value={PRICE} />
                  <Divider />
                  <Row label="Do zapłaty" value={PRICE} strong />
                </Card>
                <Notice>Obiekty szkolne po lekcjach są bezpłatne dla mieszkańców Lublina.</Notice>
              </>
            )}

            {step === 4 && (
              <>
                <Notice>Uzupełniliśmy dane z Twojego konta.</Notice>
                <ReadOnlyField label="Imię" value={user?.firstName} />
                <ReadOnlyField label="Nazwisko" value={user?.lastName} />
                <ReadOnlyField label="E-mail" value={user?.email} />
                <Checkbox checked={consent} onChange={setConsent}>
                  Akceptuję zasady korzystania z obiektu szkolnego i przyjdę o wybranej godzinie. *
                </Checkbox>
                <Text style={checkoutText.muted}>* pole wymagane</Text>
              </>
            )}

            {step === 5 && (
              <>
                <Notice>
                  Zamówienie bezpłatne. Kwota do zapłaty to {PRICE} — płatność nie jest wymagana, wystarczy potwierdzić rezerwację.
                </Notice>
                <RadioCard selected>
                  <View style={styles.payRow}>
                    <PayLogo label="0 zł" />
                    <View style={styles.shrink}>
                      <Text style={checkoutText.name}>Bez płatności</Text>
                      <Text style={checkoutText.muted}>Potwierdź i odbierz bilet</Text>
                    </View>
                  </View>
                </RadioCard>
                <SectionTitle>Dostępne przy płatnych zamówieniach</SectionTitle>
                {[
                  ['BLIK', 'BLIK', 'Kod z aplikacji banku'],
                  ['P24', 'Szybki przelew', 'Przelewy24 / PayU'],
                  ['VISA', 'Karta płatnicza', 'Visa, Mastercard'],
                  ['G Pay', 'Google Pay / Apple Pay', 'Portfel w telefonie'],
                ].map(([logo, name, hint]) => (
                  <RadioCard key={name} selected={false} disabled>
                    <View style={styles.payRow}>
                      <PayLogo label={logo} />
                      <View style={styles.shrink}>
                        <Text style={checkoutText.name}>{name}</Text>
                        <Text style={checkoutText.muted}>{hint}</Text>
                      </View>
                    </View>
                  </RadioCard>
                ))}
              </>
            )}
          </ScrollView>

          {step === 1 && (
            <CheckoutFooter label={`Razem (${people} ${people === 1 ? 'osoba' : 'os.'})`} value={PRICE}>
              <Button title="Wybierz termin" onPress={() => setStep(2)} />
            </CheckoutFooter>
          )}
          {step === 2 && (
            <CheckoutFooter label={selectionValid && range ? `${dayLabel(day).weekday} ${dayLabel(day).day} · ${rangeText}` : 'Nie wybrano terminu'} value={PRICE}>
              <Button title="Dalej — podsumowanie" onPress={() => setStep(3)} disabled={!selectionValid} />
            </CheckoutFooter>
          )}
          {step === 3 && (
            <CheckoutFooter>
              <Button title="Przejdź do danych" onPress={() => setStep(4)} />
              <Button title="Zmień termin" variant="secondary" onPress={() => setStep(2)} />
            </CheckoutFooter>
          )}
          {step === 4 && (
            <CheckoutFooter label="Do zapłaty" value={PRICE}>
              <Button title="Dalej — płatność" onPress={() => setStep(5)} disabled={!consent} />
            </CheckoutFooter>
          )}
          {step === 5 && (
            <CheckoutFooter label="Do zapłaty" value={PRICE}>
              <Button title="Potwierdzam rezerwację" onPress={confirm} />
            </CheckoutFooter>
          )}
        </>
      )}
    </SafeAreaView>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.input}>
        <Text style={[styles.inputText, !value && styles.inputEmpty]}>{value || 'Nie podano w koncie'}</Text>
      </View>
    </View>
  );
}

function Processing() {
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={colors.green} />
      <Text style={checkoutText.name}>Potwierdzamy rezerwację…</Text>
      <Text style={[checkoutText.muted, styles.centerText]}>Nie zamykaj aplikacji. To potrwa tylko chwilę.</Text>
    </View>
  );
}

function Success({
  reservation,
  facilityName,
  people,
  onTicket,
  onList,
}: {
  reservation: Reservation;
  facilityName: string;
  people: number;
  onTicket: () => void;
  onList: () => void;
}) {
  return (
    <ScrollView contentContainerStyle={styles.center}>
      <View style={styles.bigIcon}>
        <Svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke={colors.greenInk} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M5 12.5l4.5 4.5L19 7.5" />
        </Svg>
      </View>
      <Text style={styles.doneTitle}>Gotowe!</Text>
      <Text style={[checkoutText.muted, styles.centerText]}>
        Rezerwacja <Text style={styles.bold}>{ticketNumber(reservation.id)}</Text> została potwierdzona. Bilet znajdziesz w zakładce Rezerwacje.
      </Text>
      <Card style={[styles.gapCard, styles.fullWidth]}>
        <Row label="Obiekt" value={facilityName} />
        <Row label="Termin" value={formatRange(reservation.startsAt, reservation.endsAt)} />
        <Row label="Osoby" value={String(people)} />
        <Row label="Zapłacono" value={PRICE} strong />
      </Card>
      <View style={styles.fullWidth}>
        <Button title="Pokaż bilet" onPress={onTicket} />
      </View>
      <View style={styles.fullWidth}>
        <Button title="Wróć do obiektów" variant="secondary" onPress={onList} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md, flexGrow: 1 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  spaced: { marginTop: spacing.sm },
  shrink: { flexShrink: 1 },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text },
  link: { fontSize: fontSize.body, fontWeight: '700', color: colors.greenInk },
  gapCard: { gap: spacing.sm },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + spacing.xs },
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
  field: { gap: spacing.xs },
  input: {
    minHeight: layout.fieldHeight,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm + spacing.xs,
    justifyContent: 'center',
  },
  inputText: { fontSize: fontSize.body, color: colors.text },
  inputEmpty: { color: colors.textMuted },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: spacing.lg },
  centerText: { textAlign: 'center', fontSize: fontSize.body, lineHeight: 21 },
  bigIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: { fontSize: fontSize.title, fontWeight: '800', color: colors.text },
  bold: { fontWeight: '700', color: colors.text },
  fullWidth: { alignSelf: 'stretch' },
});
