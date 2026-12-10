import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { colors, fontSize, layout, radius, spacing } from './theme';

type Props = {
  title: string;
  description?: string;
  actionTitle?: string;
  onAction?: () => void;
  /** Opcjonalna ikona w zielonym kafelku nad tytułem (np. <FacilityIcon />). */
  icon?: ReactNode;
};

export function EmptyState({ title, description, actionTitle, onAction, icon }: Props) {
  return (
    <View style={styles.container}>
      {icon && <View style={styles.tile}>{icon}</View>}
      <Text style={styles.title}>{title}</Text>
      {description && <Text style={styles.description}>{description}</Text>}
      {actionTitle && onAction && <Button title={actionTitle} variant="secondary" onPress={onAction} style={styles.action} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.lg },
  tile: {
    width: layout.iconTile + 20,
    height: layout.iconTile + 20,
    borderRadius: radius.lg,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'center' },
  description: { fontSize: fontSize.body, lineHeight: 21, color: colors.textMuted, textAlign: 'center', maxWidth: 300 },
  action: { marginTop: spacing.sm, alignSelf: 'stretch' },
});
