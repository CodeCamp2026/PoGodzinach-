import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button, colors, fontSize, radius, spacing } from '@/components/ui';

/**
 * Pokaz NFC wyłącznie we frontendzie (działa też w Expo Go): po kliknięciu NFC
 * po 5 s pojawia się popup „Bilet prawidłowy”. Bez backendu i bez modułu natywnego.
 * false = wraca prawdziwa obsługa NFC (moduł pogodzinach-nfc + backend).
 */
export const NFC_DEMO = true;

export const NFC_DEMO_SECONDS = 5;

/** Odliczanie pokazu: start() → po 5 s `done` = true. Zatrzymuje się po wyjściu z ekranu. */
export function useNfcDemo() {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  useEffect(() => {
    if (secondsLeft === null) return;
    timer.current = setTimeout(() => {
      if (secondsLeft > 1) return setSecondsLeft(secondsLeft - 1);
      setSecondsLeft(null);
      setDone(true);
    }, 1000);
    return clear;
  }, [secondsLeft]);

  const reset = useCallback(() => {
    clear();
    setSecondsLeft(null);
    setDone(false);
  }, []);

  useFocusEffect(useCallback(() => reset, [reset]));

  return {
    running: secondsLeft !== null,
    secondsLeft,
    done,
    start: useCallback(() => {
      setDone(false);
      setSecondsLeft(NFC_DEMO_SECONDS);
    }, []),
    reset,
  };
}

/** Ekran „trzymaj telefony razem” w trakcie odliczania. */
export function NfcWaiting({ text, secondsLeft, onCancel }: { text: string; secondsLeft: number; onCancel?: () => void }) {
  return (
    <View style={styles.waiting}>
      <View style={styles.pulse}>
        <NfcGlyph />
      </View>
      <Text style={styles.waitingTitle}>{text}</Text>
      <View style={styles.row}>
        <ActivityIndicator color={colors.greenInk} />
        <Text style={styles.muted}>Odczyt NFC… {secondsLeft} s</Text>
      </View>
      {onCancel && <Button title="Anuluj" variant="secondary" onPress={onCancel} />}
    </View>
  );
}

/** Popup „Bilet prawidłowy”. */
export function TicketValidModal({
  visible,
  lines,
  onClose,
}: {
  visible: boolean;
  lines: (string | null | undefined)[];
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityRole="alert">
          <View style={styles.check}>
            <Svg width={36} height={36} viewBox="0 0 24 24" fill="none">
              <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={colors.greenInk} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
          <Text style={styles.title}>Bilet prawidłowy</Text>
          {lines.filter(Boolean).map((line) => (
            <Text key={line} style={styles.line}>
              {line}
            </Text>
          ))}
          <View style={styles.button}>
            <Button title="OK" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function NfcGlyph() {
  return (
    <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8.5 8.5a5 5 0 0 1 0 7M11.5 6a8.5 8.5 0 0 1 0 12M14.5 3.5a12 12 0 0 1 0 17M5.5 11a1.5 1.5 0 0 1 0 2"
        stroke={colors.greenInk}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  waiting: { alignItems: 'stretch', gap: spacing.md, paddingVertical: spacing.xl },
  pulse: {
    alignSelf: 'center',
    width: 88,
    height: 88,
    borderRadius: radius.round,
    borderWidth: 2,
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitingTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  muted: { fontSize: fontSize.md, color: colors.textMuted },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  check: {
    width: 72,
    height: 72,
    borderRadius: radius.round,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  title: { fontSize: fontSize.title, fontWeight: '800', color: colors.greenInk, textAlign: 'center' },
  line: { fontSize: fontSize.md, color: colors.text, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: spacing.sm },
});
