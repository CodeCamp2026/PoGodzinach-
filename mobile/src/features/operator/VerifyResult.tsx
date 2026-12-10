import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { VerifyResponse } from '@/api/types';
import { Button, colors, spacing } from '@/components/ui';

/** Wynik weryfikacji: odpowiedź backendu albo błąd żądania (np. brak połączenia). */
export type VerifyOutcome = { kind: 'response'; response: VerifyResponse } | { kind: 'error'; message: string };

type Props = {
  outcome: VerifyOutcome;
  onNext: () => void;
};

const REASONS: Record<string, string> = {
  TOKEN_EXPIRED: 'Kod wygasł. Poproś o wygenerowanie nowego kodu.',
  TOKEN_REVOKED: 'Kod został unieważniony. Poproś o aktualny kod.',
  TOKEN_ALREADY_USED: 'Kod został już wykorzystany (wejście i wyjście).',
  ACCESS_DENIED: 'Kod nieprawidłowy albo brak rezerwacji na ten obiekt.',
};

function reasonText(reason: string | undefined): string {
  if (!reason) return 'Odmowa dostępu.';
  return REASONS[reason] ?? `Odmowa dostępu (${reason}).`;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

const GREEN = colors.success;
const BLUE = colors.primary;
const RED = colors.danger;

/** Pełnoekranowy wynik — decyzja zawsze pochodzi z backendu. */
export function VerifyResult({ outcome, onNext }: Props) {
  let color: string = RED;
  let title = 'ODMOWA';
  let details: string[] = [];

  if (outcome.kind === 'error') {
    details = [outcome.message];
  } else {
    const r = outcome.response;
    if (r.granted) {
      color = r.direction === 'EXIT' ? BLUE : GREEN;
      title = r.direction === 'EXIT' ? 'WYJŚCIE' : 'WEJŚCIE';
    } else {
      details = [reasonText(r.reason)];
    }
    if (r.facilityName) details.push(r.facilityName);
    if (r.granted && r.validUntil) details.push(`Rezerwacja do ${formatTime(r.validUntil)}`);
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: color }]} edges={['bottom', 'left', 'right']}>
      <View style={styles.center} accessibilityRole="alert">
        <Text style={styles.title}>{title}</Text>
        {details.map((line) => (
          <Text key={line} style={styles.detail}>
            {line}
          </Text>
        ))}
      </View>
      <Button title="Skanuj dalej" variant="secondary" onPress={onNext} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg, gap: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  title: { color: '#FFFFFF', fontSize: 56, fontWeight: '800', textAlign: 'center' },
  detail: { color: '#FFFFFF', fontSize: 22, fontWeight: '600', textAlign: 'center' },
});
