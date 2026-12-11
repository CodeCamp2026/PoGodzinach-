import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { checkIn } from '@/api/access';
import { getReservation } from '@/api/reservations';
import type { CheckInResponse, Reservation } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { Button, ErrorMessage, Loading, Screen, colors, errorMessage, fontSize, radius, spacing } from '@/components/ui';
import { AccessResult } from '@/features/access/AccessResult';
import { forgetCredential, getCredential } from '@/features/access/credentials';
import { QrScanner } from '@/features/access/QrScanner';
import { reasonText } from '@/features/access/reasons';
import { NFC_DEMO, NfcWaiting, TicketValidModal, useNfcDemo } from '@/features/access/nfcDemo';
import { useNfcUnavailableReason } from '@/features/access/useNfcStatus';
import { formatRange, formatTime } from '@/features/reservations/format';
import { QrIcon } from '@/features/reservations/QrIcon';

import { nfc } from '../../../../modules/pogodzinach-nfc';

/** Tyle czasu telefon udaje kartę po naciśnięciu przycisku. */
const CARD_SECONDS = 60;
const QR_ICON_SIZE = 72;

type State =
  | { name: 'idle' }
  | { name: 'scanning' }
  | { name: 'busy' }
  | { name: 'card'; secondsLeft: number }
  | { name: 'cardRead' }
  | { name: 'result'; response: CheckInResponse }
  | { name: 'error'; message: string };

export default function AccessScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const nfcUnavailable = useNfcUnavailableReason('card');
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [state, setState] = useState<State>({ name: 'idle' });
  const demo = useNfcDemo();
  // Odpowiedzi, które wrócą po wyjściu z ekranu, nie mogą włączyć karty.
  const focused = useRef(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setReservation(await getReservation(id));
    } catch (e) {
      setLoadError(errorMessage(e));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      void load();
      const subscription = nfc?.addListener('onCardRead', () => setState({ name: 'cardRead' }));
      // Moduł natywny wyłącza kartę w tle; ekran nie może udawać, że nadal działa.
      const appState = AppState.addEventListener('change', (next) => {
        if (next !== 'active') setState((s) => (s.name === 'card' ? { name: 'idle' } : s));
      });
      return () => {
        focused.current = false;
        appState.remove();
        subscription?.remove();
        nfc?.stopCard();
        setState({ name: 'idle' });
      };
    }, [load]),
  );

  const secondsLeft = state.name === 'card' ? state.secondsLeft : null;
  useEffect(() => {
    if (secondsLeft === null) return;
    const timer = setTimeout(() => {
      if (secondsLeft > 1) return setState({ name: 'card', secondsLeft: secondsLeft - 1 });
      nfc?.stopCard();
      setState({ name: 'idle' });
    }, 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  async function submit(challengeCode: string) {
    if (!user) return;
    setState({ name: 'busy' });
    try {
      const credential = await getCredential(user.id, id);
      const response = await checkIn({ challengeCode, credential });
      // Takie poświadczenie już nie zadziała — przy następnej próbie wydamy nowe.
      if (response.reason === 'TOKEN_REVOKED' || response.reason === 'TOKEN_INVALID') {
        await forgetCredential(user.id, id);
      }
      if (focused.current) setState({ name: 'result', response });
    } catch (e) {
      if (focused.current) setState({ name: 'error', message: errorMessage(e) });
    }
  }

  async function startCard() {
    if (!user || !nfc) return;
    setState({ name: 'busy' });
    try {
      const credential = await getCredential(user.id, id);
      if (!focused.current) return;
      nfc.startCard(credential, CARD_SECONDS * 1000);
      setState({ name: 'card', secondsLeft: CARD_SECONDS });
    } catch (e) {
      if (focused.current) setState({ name: 'error', message: errorMessage(e) });
    }
  }

  const title = <Stack.Screen options={{ title: 'Wejście i wyjście' }} />;

  if (!reservation) {
    return (
      <Screen>
        {title}
        {loadError ? <ErrorMessage message={loadError} onRetry={load} /> : <Loading />}
      </Screen>
    );
  }

  if (state.name === 'scanning') {
    return (
      <>
        {title}
        <QrScanner onCode={submit} onCancel={() => setState({ name: 'idle' })} />
      </>
    );
  }

  if (state.name === 'result') {
    const { response } = state;
    return (
      <>
        {title}
        <AccessResult
          tone={response.granted ? 'granted' : 'denied'}
          title={response.granted ? 'DOSTĘP PRZYZNANY' : 'ODMOWA'}
          details={
            response.granted
              ? [response.facilityName, response.validUntil && `Rezerwacja do ${formatTime(response.validUntil)}`]
              : [reasonText(response.reason)]
          }
          nextLabel="Gotowe"
          onNext={() => setState({ name: 'idle' })}
        />
      </>
    );
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      {title}
      <View style={styles.heading}>
        <Text style={styles.name}>{reservation.facilityName ?? 'Obiekt sportowy'}</Text>
        <Text style={styles.time}>{formatRange(reservation.startsAt, reservation.endsAt)}</Text>
      </View>

      {state.name === 'busy' && <Loading text="Chwila…" />}

      {state.name === 'card' && (
        <>
          <Text style={styles.info}>Przyłóż telefon do telefonu pracownika. Ekran musi być odblokowany.</Text>
          <Text style={styles.countdown}>{state.secondsLeft} s</Text>
          <Button
            title="Anuluj"
            variant="secondary"
            onPress={() => {
              nfc?.stopCard();
              setState({ name: 'idle' });
            }}
          />
        </>
      )}

      {state.name === 'cardRead' && (
        <>
          <Text style={styles.info}>Telefon odczytany. Wynik zobaczysz na telefonie pracownika.</Text>
          <Button title="Gotowe" variant="secondary" onPress={() => setState({ name: 'idle' })} />
        </>
      )}

      {state.name === 'error' && <ErrorMessage message={state.message} onRetry={() => setState({ name: 'idle' })} />}

      {state.name === 'idle' && demo.running && (
        <NfcWaiting
          text="Przyłóż telefon do telefonu pracownika."
          secondsLeft={demo.secondsLeft ?? 0}
          onCancel={demo.reset}
        />
      )}

      {state.name === 'idle' && !demo.running && (
        <>
          <View style={styles.tile}>
            <QrIcon size={QR_ICON_SIZE} color={colors.greenInk} />
          </View>
          <Text style={styles.info}>
            Poproś pracownika o kod QR i zeskanuj go — przy wejściu i przy wyjściu.
          </Text>
          <View style={styles.actions}>
            <Button title="Skanuj kod pracownika" icon={<QrIcon />} onPress={() => setState({ name: 'scanning' })} />
            {NFC_DEMO ? (
              <Button title="Użyj NFC" variant="secondary" onPress={demo.start} />
            ) : nfcUnavailable ? (
              <Text style={styles.muted}>{nfcUnavailable}</Text>
            ) : (
              <Button title="Użyj NFC" variant="secondary" onPress={startCard} />
            )}
          </View>
        </>
      )}

      <TicketValidModal
        visible={demo.done}
        lines={[reservation.facilityName, formatRange(reservation.startsAt, reservation.endsAt)]}
        onClose={demo.reset}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, alignItems: 'stretch', paddingTop: spacing.lg + spacing.xs },
  heading: { alignItems: 'center', gap: spacing.xs },
  name: { fontSize: fontSize.title, fontWeight: '700', color: colors.text, textAlign: 'center' },
  time: { fontSize: fontSize.body, color: colors.textMuted, textAlign: 'center' },
  tile: {
    alignSelf: 'center',
    padding: spacing.lg,
    borderRadius: radius.tile,
    borderWidth: 2,
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
  },
  info: { fontSize: fontSize.md, color: colors.text, textAlign: 'center' },
  countdown: { fontSize: fontSize.result, fontWeight: '800', color: colors.greenInk, textAlign: 'center' },
  actions: { marginTop: 'auto', gap: spacing.sm },
  muted: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'center' },
});
