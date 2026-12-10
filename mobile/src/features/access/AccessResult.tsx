import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, colors, spacing } from '@/components/ui';

type Props = {
  tone: 'granted' | 'exit' | 'denied';
  title: string;
  details?: (string | undefined)[];
  nextLabel: string;
  onNext: () => void;
};

const TONES = { granted: colors.success, exit: colors.primary, denied: colors.danger };

/** Pełnoekranowy wynik — decyzja zawsze pochodzi z backendu. */
export function AccessResult({ tone, title, details = [], nextLabel, onNext }: Props) {
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: TONES[tone] }]} edges={['bottom', 'left', 'right']}>
      <View style={styles.center} accessibilityRole="alert">
        <Text style={styles.title}>{title}</Text>
        {details.filter(Boolean).map((line) => (
          <Text key={line} style={styles.detail}>
            {line}
          </Text>
        ))}
      </View>
      <Button title={nextLabel} variant="secondary" onPress={onNext} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // flexGrow zamiast flex: wynik bywa wewnątrz ScrollView, gdzie flex: 1 daje zerową wysokość.
  container: { flexGrow: 1, minHeight: 360, padding: spacing.lg, gap: spacing.lg },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  title: { color: '#FFFFFF', fontSize: 44, fontWeight: '800', textAlign: 'center' },
  detail: { color: '#FFFFFF', fontSize: 22, fontWeight: '600', textAlign: 'center' },
});
