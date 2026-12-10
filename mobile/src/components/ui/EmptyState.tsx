import { StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { colors, fontSize, spacing } from './theme';

type Props = {
  title: string;
  description?: string;
  actionTitle?: string;
  onAction?: () => void;
};

export function EmptyState({ title, description, actionTitle, onAction }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      {description && <Text style={styles.description}>{description}</Text>}
      {actionTitle && onAction && <Button title={actionTitle} variant="secondary" onPress={onAction} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.lg },
  title: { fontSize: fontSize.lg, fontWeight: '600', color: colors.text, textAlign: 'center' },
  description: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center' },
});
