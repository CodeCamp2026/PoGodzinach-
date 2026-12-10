import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, spacing } from './theme';

type Props = {
  children: ReactNode;
  /** Przewijana zawartość (formularze, długie treści). Nie używaj z FlatList. */
  scroll?: boolean;
  /** Krawędzie bezpiecznego obszaru; ekrany pod nagłówkiem zwykle potrzebują tylko dołu i boków. */
  edges?: Edge[];
  /** Dodatkowy styl kontenera treści (np. inne odstępy). */
  contentStyle?: StyleProp<ViewStyle>;
};

export function Screen({ children, scroll = false, edges = ['bottom', 'left', 'right'], contentStyle }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.content, contentStyle]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md },
  fill: { flex: 1 },
});
