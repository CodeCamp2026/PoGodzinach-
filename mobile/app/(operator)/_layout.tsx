import { Stack, router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Header, colors, fontSize, radius, spacing } from '@/components/ui';

// Operator wejścia widzi wyłącznie ekrany kontroli wejścia (MOBILE-4: index = wybór obiektu, scan = skaner). Bez zakładek.
export default function OperatorLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Kontrola wejścia', header: () => <Header title="Kontrola wejścia" right={<LogoutButton />} /> }} />
      <Stack.Screen
        name="scan"
        options={{
          title: 'Skanowanie',
          header: ({ options }) => <Header title={options.title ?? 'Skanowanie'} onBack={() => router.back()} right={<LogoutButton />} />,
        }}
      />
    </Stack>
  );
}

function LogoutButton() {
  const { logout } = useAuth();
  return (
    <Pressable accessibilityRole="button" onPress={logout} style={({ pressed }) => [styles.logout, pressed && styles.pressed]}>
      <Text style={styles.logoutText}>Wyloguj</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  logout: {
    height: 40,
    paddingHorizontal: 14,
    marginRight: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  logoutText: { fontSize: fontSize.chip, fontWeight: '600', color: colors.text },
});
