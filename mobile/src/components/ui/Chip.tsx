import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, fontSize, layout, radius } from './theme';

type Props = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  /** Ikona 20 px przed tekstem, np. <FacilityIcon type="PITCH" size={20} />. */
  icon?: ReactNode;
};

/** Chip filtra: wybrany zielony z ciemnym tekstem, pozostałe białe z ramką. */
export function Chip({ label, selected = false, onPress, icon }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.base, selected ? styles.selected : styles.idle, pressed && styles.pressed]}
    >
      {icon}
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: layout.chipHeight,
    paddingHorizontal: 14,
    borderRadius: radius.chip,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  idle: { backgroundColor: colors.bg, borderColor: colors.border },
  selected: { backgroundColor: colors.green, borderColor: colors.green },
  pressed: { opacity: 0.7 },
  text: { fontSize: fontSize.chip, fontWeight: '600', color: colors.text },
});
