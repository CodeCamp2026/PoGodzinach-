import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Header, colors, layout } from '@/components/ui';

type TabIcon = 'map' | 'list' | 'reservations' | 'account';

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
        {name === 'account' && (
          <>
            <Circle cx="12" cy="8" r="3.6" />
            <Path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4" />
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

// Dolny pasek mieszkańca: ikona + podpis. Ekrany szczegółów są w stosie nad zakładkami ((user)/_layout.tsx).
export default function UserTabsLayout() {
  return (
    <Tabs
      // Systemowe „wstecz” z innej zakładki wraca na mapę, z mapy zamyka aplikację.
      backBehavior="firstRoute"
      screenOptions={{
        header: ({ options }) => <Header title={options.title ?? ''} />,
        tabBarShowLabel: true,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarActiveTintColor: colors.greenInk,
        tabBarInactiveTintColor: colors.iconInactive,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border, borderTopWidth: 1 },
      }}
    >
      <Tabs.Screen
        name="map"
        options={{
          title: 'Mapa',
          tabBarLabel: 'Mapa',
          tabBarAccessibilityLabel: 'Mapa',
          tabBarIcon: tabIcon('map'),
          header: () => <Header title="Sport po dzwonku" brand />,
        }}
      />
      <Tabs.Screen
        name="list"
        options={{ title: 'Obiekty', tabBarLabel: 'Obiekty', tabBarAccessibilityLabel: 'Lista obiektów', tabBarIcon: tabIcon('list') }}
      />
      <Tabs.Screen
        name="reservations"
        options={{
          title: 'Moje rezerwacje',
          tabBarLabel: 'Rezerwacje',
          tabBarAccessibilityLabel: 'Moje rezerwacje',
          tabBarIcon: tabIcon('reservations'),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: 'Konto', tabBarLabel: 'Konto', tabBarAccessibilityLabel: 'Konto', tabBarIcon: tabIcon('account') }}
      />
    </Tabs>
  );
}
