import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AccessDirection } from '@/api/types';
import { Button, EmptyState, Screen, spacing } from '@/components/ui';
import { NfcReaderPanel } from '@/features/operator/NfcReaderPanel';
import { QrChallenge } from '@/features/operator/QrChallenge';

type Mode = 'QR' | 'NFC';

export default function OperatorAccess() {
  const { facilityId, facilityName } = useLocalSearchParams<{ facilityId?: string; facilityName?: string }>();
  const [mode, setMode] = useState<Mode>('QR');
  const [direction, setDirection] = useState<AccessDirection>('ENTRY');
  // Zmiana numeru zaczyna obsługę następnej osoby od zera.
  const [run, setRun] = useState(0);
  const next = () => setRun((n) => n + 1);

  if (!facilityId) {
    return (
      <Screen>
        <EmptyState title="Nie wybrano obiektu" actionTitle="Wybierz obiekt" onAction={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: facilityName ?? 'Kontrola wejścia' }} />
      <Switch
        value={mode}
        options={[
          ['QR', 'Kod QR'],
          ['NFC', 'NFC'],
        ]}
        onChange={setMode}
      />
      {mode === 'QR' ? (
        <>
          <Switch
            value={direction}
            options={[
              ['ENTRY', 'Wejście'],
              ['EXIT', 'Wyjście'],
            ]}
            onChange={setDirection}
          />
          <QrChallenge key={`${direction}-${run}`} facilityId={facilityId} direction={direction} onNext={next} />
        </>
      ) : (
        <NfcReaderPanel key={run} facilityId={facilityId} onNext={next} />
      )}
      <Button title="Zmień obiekt" variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}

function Switch<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.switch}>
      {options.map(([option, label]) => (
        <View key={option} style={styles.option}>
          <Button title={label} variant={option === value ? 'primary' : 'secondary'} onPress={() => onChange(option)} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  switch: { flexDirection: 'row', gap: spacing.sm },
  option: { flex: 1 },
});
