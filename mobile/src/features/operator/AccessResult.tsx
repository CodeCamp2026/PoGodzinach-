import { StyleSheet, Text, View } from 'react-native';

import { describeOutcome } from './messages';
import type { VerificationOutcome } from './types';

const COLORS = { granted: '#15803d', denied: '#b91c1c', failed: '#a16207' };

export function AccessResult({ outcome }: { outcome: VerificationOutcome }) {
  const { title, details } = describeOutcome(outcome);

  return (
    <View accessibilityLiveRegion="assertive" style={[styles.box, { backgroundColor: COLORS[outcome.kind] }]}>
      <Text style={styles.title}>{title}</Text>
      {details.map((line) => (
        <Text key={line} style={styles.detail}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 12, padding: 24, gap: 8 },
  title: { color: '#ffffff', fontSize: 28, fontWeight: '800', textAlign: 'center' },
  detail: { color: '#ffffff', fontSize: 17, textAlign: 'center' },
});
