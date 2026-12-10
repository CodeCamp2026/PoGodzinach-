import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Header, colors, layout } from '@/components/ui';

type TabIcon = 'map' | 'list' | 'reservations';

// Ikony dolnego paska z mobile/design/screens (28 px; aktywna greenInk i grubsza kreska).
function tabIcon(name: TabIcon) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => {
    const stroke = typeof color === 'string' ? color : colors.iconInactive;
    return (
      <Svg
        width={layout.tabIconSize}
        height={layout.tabIconSize}
        viewBox="0 0 24 24"
        fill="none"
        stroke={stroke}
        strokeWidth={focused ? 2.2 : 1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {name === 'map' && (
          <>
            <Path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
            <Circle cx="12" cy="10" r="2.4" />
          </>
        )}
        {name === 'list' && (
          <>
            <Path d="M8 6h12M8 12h12M8 18h12" />
            <Circle cx="4" cy="6" r="1" />
            <Circle cx="4" cy="12" r="1" />
            <Circle cx="4" cy="18" r="1" />
          </>
        )}
        {name === 'reservations' && (
          <>
            <Rect x="4" y="5" width="16" height="15" rx="3" />
            <Path d="M4 10h16M9 3v4M15 3v4" />
          </>
        )}
      </Svg>
    );
  };
}

// Ekrany poza paskiem (konto, obiekt) chowamy przez `tabBarButton`, NIE przez `href: null`:
// w expo-router 58 `href: null` oznacza zakładkę jako ukrytą, a aktywna ukryta zakładka jest od razu
// przekierowywana na zakładkę początkową (mapę) — przez to „Zarezerwuj termin” wracało na mapę.
const hideFromTabBar = () => null;

// Zakładki mieszkańca: same ikony (Mapa, Lista, Rezerwacje). Konto otwiera kółko w nagłówku.
// Ekrany tworzą ich właściciele (MOBILE-2: map, list, facility; MOBILE-3: reservations).
export default function UserLayout() {
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        header: ({ options }) => <Header title={options.title ?? ''} />,
        tabBarShowLabel: false,
        tabBarActiveTintColor: colors.greenInk,
        tabBarInactiveTintColor: colors.iconInactive,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border, borderTopWidth: 1 },
      }}
    >
      <Tabs.Screen
        name="map"
        options={{
          title: 'Mapa',
          tabBarAccessibilityLabel: 'Mapa',
          tabBarIcon: tabIcon('map'),
          header: () => <Header title="Sport po dzwonku" brand />,
        }}
      />
      <Tabs.Screen name="list" options={{ title: 'Obiekty', tabBarAccessibilityLabel: 'Lista obiektów', tabBarIcon: tabIcon('list') }} />
      <Tabs.Screen
        name="reservations"
        options={{ title: 'Rezerwacje', headerShown: false, tabBarAccessibilityLabel: 'Moje rezerwacje', tabBarIcon: tabIcon('reservations') }}
      />
      {/* Konto — poza paskiem, otwierane kółkiem w nagłówku. */}
      <Tabs.Screen
        name="account"
        options={{ tabBarButton: hideFromTabBar, title: 'Konto', header: () => <Header title="Konto" onBack={() => router.back()} /> }}
      />
      {/* Szczegóły obiektu i rezerwacja — poza paskiem zakładek, z własnym stosem. */}
      <Tabs.Screen name="facility" options={{ tabBarButton: hideFromTabBar, headerShown: false }} />
    </Tabs>
  );
}
