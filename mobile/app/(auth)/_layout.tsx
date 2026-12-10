import { Stack, router } from 'expo-router';

import { Header } from '@/components/ui';

export default function AuthLayout() {
  return (
    <Stack>
      <Stack.Screen name="login" options={{ title: 'Logowanie', headerShown: false }} />
      <Stack.Screen
        name="register"
        options={{ title: 'Załóż konto', header: () => <Header title="Załóż konto" onBack={() => router.back()} /> }}
      />
    </Stack>
  );
}
