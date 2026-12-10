import { Redirect } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { Button, ErrorMessage, Loading, Screen, colors, fontSize, spacing } from '@/components/ui';

// Punkt startowy: po GET /auth/me kieruje do grupy ekranów właściwej dla roli.
export default function Index() {
  const { status, user, error, reload, logout } = useAuth();

  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.fill}>
        <Loading text="Wczytywanie sesji…" />
      </SafeAreaView>
    );
  }

  if (status === 'error') {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']}>
        <ErrorMessage message={error ?? 'Nie udało się wczytać sesji.'} onRetry={reload} />
        <Button title="Wyloguj" variant="secondary" onPress={logout} />
      </Screen>
    );
  }

  if (!user) return <Redirect href="/login" />;
  if (user.role === 'USER') return <Redirect href="/map" />;
  if (user.role === 'SCHOOL_OPERATOR') return <Redirect href="/(operator)" />;

  // SCHOOL_DIRECTOR i MOSIR_ADMIN pracują w panelu web.
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <Text style={styles.title}>Ta rola korzysta z panelu web</Text>
      <Text style={styles.text}>
        Konto {user.email} ma rolę {user.role === 'MOSIR_ADMIN' ? 'administratora MOSiR' : 'dyrektora szkoły'}.
        Zarządzanie obiektami, dostępnością i rezerwacjami jest dostępne w panelu webowym.
      </Text>
      <Button title="Wyloguj" onPress={logout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text, marginTop: spacing.xl },
  text: { fontSize: fontSize.md, color: colors.textMuted },
});
