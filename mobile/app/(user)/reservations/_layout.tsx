import { Stack, router } from 'expo-router';

import { Header } from '@/components/ui';

// Stos zakładki Rezerwacje: index, [id]/index, [id]/qr (MOBILE-3).
// Tytuły pozostałych ekranów ustawiają ich właściciele przez <Stack.Screen options={{ title }} />; mają strzałkę wstecz.
export default function ReservationsLayout() {
  return (
    <Stack screenOptions={{ header: ({ options }) => <Header title={options.title ?? ''} onBack={() => router.back()} /> }}>
      <Stack.Screen name="index" options={{ title: 'Moje rezerwacje', header: () => <Header title="Moje rezerwacje" /> }} />
    </Stack>
  );
}
