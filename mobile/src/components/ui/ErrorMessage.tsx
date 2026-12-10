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
      <Text style={styles.text}>{message}</Text>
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
    backgroundColor: colors.dangerBackground,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  text: { color: colors.danger, fontSize: fontSize.md },
});
