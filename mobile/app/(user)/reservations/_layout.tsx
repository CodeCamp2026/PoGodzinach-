import { Stack } from 'expo-router';

// Stos zakładki Rezerwacje: index, [id]/index, [id]/qr (MOBILE-3), [id]/nfc (MOBILE-4).
// Tytuły pozostałych ekranów ustawiają ich właściciele przez <Stack.Screen options={{ title }} />.
export default function ReservationsLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Moje rezerwacje' }} />
    </Stack>
  );
}
