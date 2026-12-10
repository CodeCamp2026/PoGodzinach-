import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Button, Screen, colors, fontSize, radius, spacing } from '@/components/ui';

export default function AccountScreen() {
  const { user, logout } = useAuth();
  if (!user) return null; // Ekran chroniony — bez użytkownika router przekieruje do logowania.

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ') || '—';

  return (
    <Screen scroll>
      <View style={styles.card}>
        <Row label="Imię i nazwisko" value={fullName} />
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
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: spacing.md },
  row: { gap: spacing.xs },
  label: { fontSize: fontSize.sm, color: colors.textMuted },
  value: { fontSize: fontSize.md, color: colors.text },
});
