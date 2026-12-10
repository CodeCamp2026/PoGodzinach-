import { Stack } from 'expo-router';
import { Pressable, Text } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { colors, fontSize } from '@/components/ui';

// Operator wejścia widzi wyłącznie ekrany kontroli wejścia (index = wybór obiektu, scan = kod QR albo NFC). Bez zakładek.
export default function OperatorLayout() {
  const { logout } = useAuth();

  return (
    <Stack
      screenOptions={{
        headerRight: () => (
          <Pressable accessibilityRole="button" onPress={logout} hitSlop={8}>
            <Text style={{ color: colors.primary, fontSize: fontSize.md, fontWeight: '600' }}>Wyloguj</Text>
          </Pressable>
        ),
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Wybór obiektu' }} />
      <Stack.Screen name="scan" options={{ title: 'Kontrola wejścia' }} />
    </Stack>
  );
}
