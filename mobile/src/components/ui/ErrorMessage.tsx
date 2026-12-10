import { StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { colors, fontSize, radius, spacing } from './theme';

type Props = {
  /** Komunikat do pokazania — zwykle ApiError.message z backendu. */
  message: string;
  onRetry?: () => void;
};

export function ErrorMessage({ message, onRetry }: Props) {
  return (
    <View style={styles.box} accessibilityRole="alert">
      <View style={styles.row}>
        <View style={styles.accent} />
        <Text style={styles.text}>{message}</Text>
      </View>
      {onRetry && <Button title="Spróbuj ponownie" variant="secondary" onPress={onRetry} />}
    </View>
  );
}

/** Zamienia dowolny złapany błąd na komunikat dla użytkownika. */
export function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Wystąpił nieoczekiwany błąd.';
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'stretch' },
  accent: { width: 4, borderRadius: 2, backgroundColor: colors.red },
  text: { flex: 1, color: colors.text, fontSize: fontSize.body, lineHeight: 21 },
});
