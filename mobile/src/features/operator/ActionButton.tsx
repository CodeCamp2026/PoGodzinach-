import { Pressable, StyleSheet, Text } from 'react-native';

type Props = { label: string; onPress: () => void; secondary?: boolean };

export function ActionButton({ label, onPress, secondary }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, secondary && styles.secondary, pressed && styles.pressed]}
    >
      <Text style={[styles.label, secondary && styles.secondaryLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { backgroundColor: '#1d4ed8', borderRadius: 12, paddingVertical: 18, alignItems: 'center' },
  secondary: { backgroundColor: 'transparent', borderWidth: 2, borderColor: '#1d4ed8', paddingVertical: 14 },
  pressed: { opacity: 0.7 },
  label: { color: '#ffffff', fontSize: 20, fontWeight: '700' },
  secondaryLabel: { color: '#1d4ed8', fontSize: 17 },
});
