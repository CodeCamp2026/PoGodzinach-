import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, spacing } from './theme';

type Props = {
  children: ReactNode;
  /** Przewijana zawartość (formularze, długie treści). Nie używaj z FlatList. */
  scroll?: boolean;
  /** Krawędzie bezpiecznego obszaru; ekrany pod nagłówkiem nawigacji zwykle potrzebują tylko dołu. */
  edges?: Edge[];
};

export function Screen({ children, scroll = false, edges = ['bottom', 'left', 'right'] }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md },
  fill: { flex: 1 },
});
