import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { colors } from '@/components/ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

function icon(name: IconName) {
  return ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={typeof color === 'string' ? color : undefined} size={size} />;
}

// Zakładki mieszkańca. Ekrany tworzą ich właściciele (MOBILE-2: map, list, facility; MOBILE-3: reservations).
export default function UserLayout() {
  return (
    <Tabs backBehavior="history" screenOptions={{ tabBarActiveTintColor: colors.primary }}>
      <Tabs.Screen name="map" options={{ title: 'Mapa', tabBarIcon: icon('map-outline') }} />
      <Tabs.Screen name="list" options={{ title: 'Lista', tabBarIcon: icon('list-outline') }} />
      <Tabs.Screen
        name="reservations"
        options={{ title: 'Rezerwacje', headerShown: false, tabBarIcon: icon('calendar-outline') }}
      />
      <Tabs.Screen name="account" options={{ title: 'Konto', tabBarIcon: icon('person-outline') }} />
      {/* Szczegóły obiektu i rezerwacja — poza paskiem zakładek, z własnym stosem. */}
      <Tabs.Screen name="facility" options={{ href: null, headerShown: false }} />
    </Tabs>
  );
}
