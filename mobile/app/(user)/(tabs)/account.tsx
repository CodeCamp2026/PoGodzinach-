import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Button, Screen, colors, fontSize, radius, spacing } from '@/components/ui';

// Konto — otwierane kółkiem w nagłówku (poza dolnym paskiem).
export default function AccountScreen() {
  const { user, logout } = useAuth();
  if (!user) return null; // Ekran chroniony — bez użytkownika router przekieruje do logowania.

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ') || '—';
  const initial = (user.firstName?.trim() || user.email).charAt(0).toUpperCase();

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={styles.initial}>{initial}</Text>
        </View>
        <Text style={styles.name}>{fullName}</Text>
        <Text style={styles.email}>{user.email}</Text>
      </View>
      <View style={styles.card}>
        <Row label="Imię i nazwisko" value={fullName} />
        <View style={styles.divider} />
        <Row label="E-mail" value={user.email} />
      </View>
      <Button title="Wyloguj się" variant="danger" onPress={logout} />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.lg },
  hero: { alignItems: 'center', gap: spacing.xs },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.round,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  initial: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  name: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  email: { fontSize: fontSize.body, color: colors.textMuted },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, gap: spacing.md },
  divider: { height: 1, backgroundColor: colors.border },
  row: { gap: spacing.xs },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textMuted },
  value: { fontSize: fontSize.md, color: colors.text },
});
