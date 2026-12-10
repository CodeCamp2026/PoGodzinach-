import { Stack } from 'expo-router';

import { EmptyState, Screen } from '@/components/ui';

// Udostępnianie credentialu przez NFC wymagało react-native-hce (emulacja tagu), które nie buduje się
// z Gradle 9 / AGP 9 i zostało usunięte. Mieszkaniec wchodzi kodem QR; operator nadal może czytać NFC.
export default function ReservationNfc() {
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Wejście przez NFC' }} />
      <EmptyState title="NFC niedostępne — użyj kodu QR" description="Wróć i pokaż operatorowi kod QR z rezerwacji." />
    </Screen>
  );
}
