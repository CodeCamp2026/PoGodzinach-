import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import type { VerifyResponse } from '@/api/types';
import { Button, colors, fontSize, radius, spacing } from '@/components/ui';

/** Wynik weryfikacji: odpowiedź backendu albo błąd żądania (np. brak połączenia). */
export type VerifyOutcome = { kind: 'response'; response: VerifyResponse } | { kind: 'error'; message: string };

type Props = {
  outcome: VerifyOutcome;
  onNext: () => void;
};

type Kind = 'entry' | 'exit' | 'deny';

// Wygląd wg mobile/design/screens/OperatorWynik.dc.html.
const LOOK: Record<Kind, { title: string; bg: string; fg: string; ringOpacity: number; icon: string }> = {
  entry: { title: 'WEJŚCIE', bg: colors.green, fg: colors.text, ringOpacity: 0.35, icon: 'M5 12.5l4.5 4.5L19 7.5' },
  exit: {
    title: 'WYJŚCIE',
    bg: colors.textMuted,
    fg: colors.white,
    ringOpacity: 0.18,
    icon: 'M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M14 8l4 4-4 4M18 12H9',
  },
  deny: { title: 'ODMOWA', bg: colors.redStrong, fg: colors.white, ringOpacity: 0.18, icon: 'M6 6l12 12M18 6L6 18' },
};

const RECHECK = 'Poproś mieszkańca o odświeżenie kodu w aplikacji.';

const REASONS: Record<string, [string, string]> = {
  TOKEN_ALREADY_USED: ['Kod został już użyty', 'Ten kod zarejestrował wejście i wyjście. Poproś o nową rezerwację.'],
  TOKEN_EXPIRED: ['Kod wygasł', RECHECK],
  TOKEN_REVOKED: ['Kod został unieważniony', RECHECK],
  ACCESS_DENIED: ['Brak dostępu', 'Kod nieprawidłowy albo brak rezerwacji na ten obiekt.'],
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function describe(outcome: VerifyOutcome): { kind: Kind; line1: string; line2: string } {
  if (outcome.kind === 'error') {
    return { kind: 'deny', line1: 'Nie udało się sprawdzić kodu', line2: outcome.message };
  }
  const r = outcome.response;
  if (!r.granted) {
    const [line1, line2] = (r.reason && REASONS[r.reason]) ?? ['Odmowa dostępu', r.reason ? `Powód: ${r.reason}` : ''];
    return { kind: 'deny', line1, line2 };
  }
  const name = r.facilityName ?? '';
  if (r.direction === 'EXIT') return { kind: 'exit', line1: name, line2: 'Wyjście zapisane. Do zobaczenia!' };
  return { kind: 'entry', line1: name, line2: r.validUntil ? `Rezerwacja do ${formatTime(r.validUntil)}` : '' };
}

/** Pełnoekranowy wynik — decyzja zawsze pochodzi z backendu. */
export function VerifyResult({ outcome, onNext }: Props) {
  const { kind, line1, line2 } = describe(outcome);
  const look = LOOK[kind];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: look.bg }]}>
      <View style={styles.content} accessibilityRole="alert">
        <View style={styles.iconWrap}>
          <View style={[styles.ring, { opacity: look.ringOpacity }]} />
          <Svg width={72} height={72} viewBox="0 0 24 24" fill="none" stroke={look.fg} strokeWidth={2.4}>
            <Path d={look.icon} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </View>
        <Text style={[styles.title, { color: look.fg }]}>{look.title}</Text>
        {line1 ? <Text style={[styles.line1, { color: look.fg }]}>{line1}</Text> : null}
        {line2 ? <Text style={[styles.line2, { color: look.fg }]}>{line2}</Text> : null}
      </View>
      <Button title="Skanuj dalej" variant={kind === 'deny' ? 'danger' : 'secondary'} onPress={onNext} />
    </SafeAreaView>
  );
}

const ICON_RING = 132;

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md + spacing.xs },
  iconWrap: { width: ICON_RING, height: ICON_RING, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: ICON_RING, height: ICON_RING, borderRadius: radius.round, backgroundColor: colors.white },
  title: { fontSize: fontSize.result, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
  line1: { fontSize: fontSize.lg, fontWeight: '600', textAlign: 'center', maxWidth: 300 },
  line2: { fontSize: fontSize.md, opacity: 0.92, textAlign: 'center', maxWidth: 300 },
});
