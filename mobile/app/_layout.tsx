import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';

function RootNavigator() {
  const { user } = useAuth();
  const role = user?.role;

  // Grupy tras dostępne wyłącznie dla właściwej roli; przy braku dostępu router wraca do index.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={!user}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'USER'}>
        <Stack.Screen name="(user)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'SCHOOL_OPERATOR'}>
        <Stack.Screen name="(operator)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
