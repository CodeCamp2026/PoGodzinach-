import { StyleSheet, Text, View } from 'react-native';

import { describeResult, type ResultState } from './messages';

const COLORS = { granted: '#15803d', denied: '#b91c1c', failed: '#a16207' };

export function AccessResult({ state }: { state: ResultState }) {
  const { kind, title, detail } = describeResult(state);

  return (
    <View accessibilityLiveRegion="assertive" style={[styles.box, { backgroundColor: COLORS[kind] }]}>
      <Text style={styles.title}>{title}</Text>
      {detail && <Text style={styles.detail}>{detail}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 12, padding: 24, gap: 8 },
  title: { color: '#ffffff', fontSize: 28, fontWeight: '800', textAlign: 'center' },
  detail: { color: '#ffffff', fontSize: 17, textAlign: 'center' },
});
