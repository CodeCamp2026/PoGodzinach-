import { Stack, router } from 'expo-router';

import { Header } from '@/components/ui';

// Stos dla facility/[id]/index.tsx (MOBILE-2) i facility/[id]/book.tsx (MOBILE-3).
// Tytuły ekranów ustawiają ich właściciele przez <Stack.Screen options={{ title }} />; nagłówek ze strzałką wstecz.
export default function FacilityLayout() {
  return <Stack screenOptions={{ header: ({ options }) => <Header title={options.title ?? ''} onBack={() => router.back()} /> }} />;
}
