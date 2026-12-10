import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fontSize, layout, radius, spacing } from './theme';

type Props = {
  title: string;
  onPress: () => void;
  /** primary: zielony z ciemnym tekstem; secondary: biały z ramką; danger: biały z czerwonym tekstem. */
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  /** Opcjonalna ikona przed tekstem. */
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
  accessibilityLabel,
}: Props) {
  const isDisabled = disabled || loading;
  const textColor = variant === 'danger' ? colors.redStrong : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [styles.base, styles[variant], (pressed || isDisabled) && styles.dimmed, style]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text style={[styles.text, { color: textColor }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.buttonHeight,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  primary: { backgroundColor: colors.green },
  secondary: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.borderStrong },
  danger: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.borderStrong },
  dimmed: { opacity: 0.6 },
  text: { fontSize: fontSize.md, fontWeight: '600' },
});
