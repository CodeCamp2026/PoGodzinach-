import { Stack, router } from 'expo-router';

import { Header } from '@/components/ui';

// Mieszkaniec: zakładki (mapa, lista, rezerwacje, konto) na dole stosu, a ekrany szczegółów
// otwierane NAD zakładkami — bez dolnego paska, ze strzałką wstecz. Dzięki temu „wstecz” zawsze
// wraca tam, skąd użytkownik przyszedł, i stare ekrany obiektu nie zostają w ukrytej zakładce.
export default function UserLayout() {
  return (
    <Stack
      screenOptions={{
        header: ({ navigation, options }) => (
          <Header
            title={options.title ?? ''}
            // Wejście z linku/powiadomienia nie ma historii — wtedy wracamy na mapę.
            onBack={() => (navigation.canGoBack() ? navigation.goBack() : router.replace('/map'))}
          />
        ),
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="facility/[id]/index" options={{ title: 'Obiekt' }} />
      <Stack.Screen name="facility/[id]/book" options={{ title: 'Rezerwacja' }} />
      <Stack.Screen name="reservations/[id]/index" options={{ title: 'Rezerwacja' }} />
      <Stack.Screen name="reservations/[id]/qr" options={{ title: 'Wejście i wyjście' }} />
    </Stack>
  );
}
