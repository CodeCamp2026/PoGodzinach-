import { Ionicons } from '@expo/vector-icons';
import type { LngLat } from '@maplibre/maplibre-react-native';

import { colors } from '@/components/ui';

/** Darmowy styl mapy OpenFreeMap (OpenStreetMap), bez klucza API. */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

/** Środek Lublina — start mapy, gdy brak zgody na lokalizację. */
export const LUBLIN_CENTER: LngLat = [22.5684, 51.2465];

export function FacilityPin({ selected = false }: { selected?: boolean }) {
  return <Ionicons name="location" size={selected ? 44 : 34} color={selected ? colors.danger : colors.primary} />;
}
