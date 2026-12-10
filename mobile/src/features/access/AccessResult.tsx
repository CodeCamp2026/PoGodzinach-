import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Button, colors, fontSize, layout, radius, spacing } from '@/components/ui';

type Tone = 'granted' | 'exit' | 'denied';

type Props = {
  tone: Tone;
  title: string;
  details?: (string | null | undefined)[];
  nextLabel: string;
  onNext: () => void;
};

// Wygląd wg mobile/design/screens/OperatorWynik.dc.html.
const LOOK: Record<Tone, { bg: string; fg: string; ringOpacity: number; icon: string }> = {
  granted: { bg: colors.green, fg: colors.text, ringOpacity: 0.35, icon: 'M5 12.5l4.5 4.5L19 7.5' },
  exit: {
    bg: colors.textMuted,
    fg: colors.white,
    ringOpacity: 0.18,
    icon: 'M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M14 8l4 4-4 4M18 12H9',
  },
  denied: { bg: colors.redStrong, fg: colors.white, ringOpacity: 0.18, icon: 'M6 6l12 12M18 6L6 18' },
};

const ICON_RING = layout.resultRing;
const ICON_SIZE = layout.resultIcon;
const TEXT_WIDTH = layout.resultTextWidth;

/** Pełnoekranowy wynik — decyzja zawsze pochodzi z backendu. */
export function AccessResult({ tone, title, details = [], nextLabel, onNext }: Props) {
  const look = LOOK[tone];
  const [first, ...rest] = details.filter((line): line is string => Boolean(line));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: look.bg }]}>
      <View style={styles.center} accessibilityRole="alert">
        <View style={styles.iconWrap}>
          <View style={[styles.ring, { opacity: look.ringOpacity }]} />
          <Svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 24 24" fill="none" stroke={look.fg} strokeWidth={2.4}>
            <Path d={look.icon} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </View>
        <Text style={[styles.title, { color: look.fg }]}>{title}</Text>
        {first && <Text style={[styles.line1, { color: look.fg }]}>{first}</Text>}
        {rest.map((line) => (
          <Text key={line} style={[styles.line2, { color: look.fg }]}>
            {line}
          </Text>
        ))}
      </View>
      <Button title={nextLabel} variant={tone === 'denied' ? 'danger' : 'secondary'} onPress={onNext} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // flexGrow zamiast flex: wynik bywa wewnątrz ScrollView, gdzie flex: 1 daje zerową wysokość.
  container: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md + spacing.xs },
  iconWrap: { width: ICON_RING, height: ICON_RING, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: ICON_RING, height: ICON_RING, borderRadius: radius.round, backgroundColor: colors.white },
  title: { fontSize: fontSize.result, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
  line1: { fontSize: fontSize.lg, fontWeight: '600', textAlign: 'center', maxWidth: TEXT_WIDTH },
  line2: { fontSize: fontSize.md, opacity: 0.92, textAlign: 'center', maxWidth: TEXT_WIDTH },
});
