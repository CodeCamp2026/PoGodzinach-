import { Ionicons } from '@expo/vector-icons';
import type { LngLat } from '@maplibre/maplibre-react-native';
import { StyleSheet, Text, TurboModuleRegistry } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/components/ui';

type MapLibreModule = typeof import('@maplibre/maplibre-react-native');

/**
 * MapLibre ładowany tylko, gdy moduł natywny istnieje (dev build).
 * W Expo Go go nie ma — wtedy `null` i ekrany pokazują wersję bez mapy.
 */
function loadMapLibre(): MapLibreModule | null {
  if (!TurboModuleRegistry.get('MLRNCameraModule')) return null;
  try {
    return require('@maplibre/maplibre-react-native') as MapLibreModule;
  } catch {
    return null;
  }
}

export const MapLibre = loadMapLibre();

/** Darmowy styl mapy OpenFreeMap (OpenStreetMap), bez klucza API. */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

/** Środek Lublina — start mapy, gdy brak zgody na lokalizację. */
export const LUBLIN_CENTER: LngLat = [22.5684, 51.2465];

export function FacilityPin({ selected = false }: { selected?: boolean }) {
  return <Ionicons name="location" size={selected ? 44 : 34} color={selected ? colors.danger : colors.primary} />;
}

export function MapUnavailableNote() {
  return <Text style={styles.note}>Mapa dostępna w pełnej wersji aplikacji</Text>;
}

const styles = StyleSheet.create({
  note: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
