import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { AccessDirection, VerifyResponse } from '@/api/types';
import { EmptyState, Screen, colors, fontSize, layout, radius, spacing } from '@/components/ui';
import { AccessResult } from '@/features/access/AccessResult';
import { reasonText } from '@/features/access/reasons';
import { NfcReaderPanel } from '@/features/operator/NfcReaderPanel';
import { QrChallenge } from '@/features/operator/QrChallenge';
import { formatTime } from '@/features/reservations/format';

type Mode = 'QR' | 'NFC';

/** Wynik do pokazania na pełnym ekranie (zawsze decyzja backendu). */
type Result = { tone: 'granted' | 'exit' | 'denied'; title: string; details: (string | null | undefined)[] };

export default function OperatorAccess() {
  const { facilityId, facilityName } = useLocalSearchParams<{ facilityId?: string; facilityName?: string }>();
  const [mode, setMode] = useState<Mode>('QR');
  const [direction, setDirection] = useState<AccessDirection>('ENTRY');
  const [result, setResult] = useState<Result | null>(null);
  // Zmiana numeru zaczyna obsługę następnej osoby od zera.
  const [run, setRun] = useState(0);
  const next = useCallback(() => {
    setResult(null);
    setRun((n) => n + 1);
  }, []);

  // QR: status challenge nie zawiera danych rezerwacji — kierunek wybrał operator, obiekt znamy z wyboru.
  const onQrDecided = useCallback(
    (granted: boolean, reason?: string) => {
      const exit = direction === 'EXIT';
      setResult(
        granted
          ? {
              tone: exit ? 'exit' : 'granted',
              title: exit ? 'WYJŚCIE' : 'WEJŚCIE',
              details: [facilityName, exit ? 'Wyjście zapisane. Do zobaczenia!' : 'Wejście zapisane.'],
            }
          : { tone: 'denied', title: 'ODMOWA', details: [reasonText(reason)] },
      );
    },
    [direction, facilityName],
  );

  // NFC: kierunek rozpoznaje backend (1. odczyt = wejście, 2. = wyjście).
  const onNfcResult = useCallback((response: VerifyResponse) => {
    const exit = response.direction === 'EXIT';
    setResult(
      response.granted
        ? {
            tone: exit ? 'exit' : 'granted',
            title: exit ? 'WYJŚCIE' : 'WEJŚCIE',
            details: [response.facilityName, response.validUntil && `Rezerwacja do ${formatTime(response.validUntil)}`],
          }
        : { tone: 'denied', title: 'ODMOWA', details: [reasonText(response.reason)] },
    );
  }, []);

  if (!facilityId) {
    return (
      <Screen>
        <EmptyState title="Nie wybrano obiektu" actionTitle="Wybierz obiekt" onAction={() => router.back()} />
      </Screen>
    );
  }

  if (result) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <AccessResult {...result} nextLabel="Następna osoba" onNext={next} />
      </>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: true, title: 'Kontrola wejścia' }} />
      <View style={styles.facilityBar}>
        <View style={styles.facilityTexts}>
          <Text style={styles.facilityLabel}>OBIEKT</Text>
          <Text style={styles.facilityName} numberOfLines={1}>
            {facilityName ?? 'Wybrany obiekt'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Zmień obiekt"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.change, pressed && styles.pressed]}
        >
          <Text style={styles.changeText}>Zmień</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Segmented
          value={mode}
          options={[
            ['QR', 'Kod QR'],
            ['NFC', 'NFC'],
          ]}
          onChange={setMode}
        />
        {mode === 'QR' ? (
          <>
            <Segmented
              value={direction}
              options={[
                ['ENTRY', 'Wejście'],
                ['EXIT', 'Wyjście'],
              ]}
              onChange={setDirection}
            />
            <QrChallenge
              key={`${direction}-${run}`}
              facilityId={facilityId}
              direction={direction}
              onDecided={onQrDecided}
              onNext={next}
            />
          </>
        ) : (
          <NfcReaderPanel key={run} facilityId={facilityId} onResult={onNfcResult} onNext={next} />
        )}
      </ScrollView>
    </View>
  );
}

/** Przełącznik segmentowy jak w projekcie (Rezerwacja: Indywidualna/Grupowa). */
function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map(([option, label]) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option)}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  facilityBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  facilityTexts: { flex: 1, gap: 2 },
  facilityLabel: { fontSize: fontSize.xs, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.5 },
  facilityName: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  change: {
    height: layout.accountSize,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.greenSoft,
    justifyContent: 'center',
  },
  changeText: { fontSize: fontSize.chip, fontWeight: '700', color: colors.greenInk },
  pressed: { opacity: 0.7 },
  content: { padding: spacing.md, gap: spacing.md },
  segmented: {
    flexDirection: 'row',
    padding: spacing.xs,
    gap: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  segment: {
    flex: 1,
    minHeight: layout.touchSize,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: { backgroundColor: colors.green },
  segmentText: { fontSize: fontSize.body, fontWeight: '600', color: colors.textMuted },
  segmentTextSelected: { color: colors.text },
});
