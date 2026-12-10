import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, fontSize, layout, radius, spacing } from './theme';

type Props = TextInputProps & {
  label: string;
  error?: string | null;
};

export function TextField({ label, error, style, ...inputProps }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.iconInactive}
        accessibilityLabel={label}
        {...inputProps}
        style={[styles.input, error ? styles.inputError : null, style]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  label: { fontSize: fontSize.sm, color: colors.textMuted, fontWeight: '600' },
  input: {
    height: layout.fieldHeight,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    backgroundColor: colors.bg,
    fontSize: fontSize.md,
    color: colors.text,
  },
  inputError: { borderColor: colors.redStrong },
  error: { color: colors.redStrong, fontSize: fontSize.sm },
});
