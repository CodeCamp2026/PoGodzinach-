import type { InitialViewState, LngLat, StyleSpecification } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TurboModuleRegistry, View } from 'react-native';

import { colors, FacilityIcon, fontSize, radius, spacing } from '@/components/ui';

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

/** Środek Lublina — start mapy, gdy brak zgody na lokalizację. */
export const LUBLIN_CENTER: LngLat = [22.5684, 51.2465];

/** Współrzędne obiektu, jeśli backend je ma (latitude/longitude są opcjonalne). */
export function facilityLngLat(facility: { latitude: number | null; longitude: number | null }): LngLat | null {
  return facility.latitude == null || facility.longitude == null ? null : [facility.longitude, facility.latitude];
}

/**
 * Początkowy widok mapy: wszystkie obiekty ze współrzędnymi w kadrze.
 * Brak obiektów → Lublin; jeden obiekt → zbliżenie na niego.
 */
export function initialMapView(
  facilities: { latitude: number | null; longitude: number | null }[],
): InitialViewState {
  const points = facilities.map(facilityLngLat).filter((p) => p !== null);
  if (points.length === 0) return { center: LUBLIN_CENTER, zoom: 12 };
  if (points.length === 1) return { center: points[0], zoom: 15 };
  const lngs = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  return {
    bounds: [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)],
    // Miejsce na chipy u góry i kartę obiektu na dole.
    padding: { top: 90, bottom: 220, left: 50, right: 50 },
  };
}

// ---------- Szary styl mapy ----------

/** Darmowy styl OpenFreeMap (OpenStreetMap), bez klucza API. Przemalowujemy go na szarości. */
const POSITRON_URL = 'https://tiles.openfreemap.org/styles/positron';

// Kolory rysunku mapy (jak w demo CodeCamp) — z theme.ts.
const MAP_WATER = colors.mapWater;
const MAP_ROAD_CASING = colors.mapRoadCasing;

/** Warstwa stylu w postaci, którą przemalowujemy (pola, których nie ruszamy, przechodzą bez zmian). */
type StyleLayer = {
  id: string;
  type: string;
  'source-layer'?: string;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
};

function recolorLayer(layer: StyleLayer): StyleLayer | null {
  const source = layer['source-layer'] ?? '';
  const paint = { ...layer.paint };

  if (layer.type === 'background') paint['background-color'] = colors.mapBg;
  else if (layer.type === 'symbol') {
    // Bez kolorowych ikon (tarcze dróg, lotniska) — zostają tylko szare podpisy.
    if (layer.layout?.['icon-image'] !== undefined) return null;
    paint['text-color'] = colors.textMuted;
    paint['text-halo-color'] = colors.white;
  } else if (source === 'water') paint['fill-color'] = MAP_WATER;
  else if (source === 'waterway') paint['line-color'] = MAP_WATER;
  else if (source === 'building') {
    paint['fill-color'] = colors.border;
    paint['fill-outline-color'] = colors.border;
  } else if (source === 'park' || source === 'landcover') paint['fill-color'] = colors.grayBadge;
  else if (source === 'landuse') paint['fill-color'] = colors.mapBg;
  else if (source === 'transportation' || source === 'aeroway') {
    const key = layer.type === 'fill' ? 'fill-color' : 'line-color';
    if (layer.id.includes('casing')) paint[key] = MAP_ROAD_CASING;
    else if (layer.id.startsWith('railway')) paint[key] = colors.borderStrong;
    else paint[key] = colors.white;
  }

  return { ...layer, paint };
}

let grayStyle: Promise<StyleSpecification | string> | null = null;

/** Po tym czasie (wolna sieć) mapa startuje na oryginalnym positronie zamiast czekać bez końca. */
const STYLE_TIMEOUT_MS = 8000;

/**
 * Pobiera positron raz na sesję i przemalowuje go.
 * Przy błędzie lub przekroczeniu czasu — oryginalny positron, a następne wejście na mapę spróbuje ponownie.
 */
function loadGrayStyle(): Promise<StyleSpecification | string> {
  if (grayStyle) return grayStyle;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), STYLE_TIMEOUT_MS);
  grayStyle = fetch(POSITRON_URL, { signal: controller.signal })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<StyleSpecification>;
    })
    .then((style) => {
      const layers = (style.layers as StyleLayer[]).map(recolorLayer).filter((layer) => layer !== null);
      return { ...style, layers } as StyleSpecification;
    })
    .catch(() => {
      grayStyle = null;
      return POSITRON_URL;
    })
    .finally(() => clearTimeout(timeout));
  return grayStyle;
}

/** Styl mapy albo `null`, dopóki się ładuje. */
export function useGrayMapStyle(): StyleSpecification | string | null {
  const [style, setStyle] = useState<StyleSpecification | string | null>(null);
  useEffect(() => {
    let active = true;
    loadGrayStyle().then((loaded) => active && setStyle(loaded));
    return () => {
      active = false;
    };
  }, []);
  return style;
}

// ---------- Elementy na mapie ----------

/** Pinezka: 40 px biała z zieloną ramką i ikoną 22; wybrana 54 px zielona z ikoną 32. */
export function FacilityPin({ type, selected = false }: { type: string; selected?: boolean }) {
  return (
    <View style={[styles.pin, selected ? styles.pinSelected : styles.pinIdle]}>
      <FacilityIcon type={type} size={selected ? 32 : 22} />
    </View>
  );
}

export function MapAttribution() {
  return <Text style={styles.attribution}>© OpenStreetMap · OpenFreeMap</Text>;
}

export function MapUnavailableNote() {
  return <Text style={styles.note}>Mapa dostępna w pełnej wersji aplikacji</Text>;
}

const styles = StyleSheet.create({
  pin: {
    borderRadius: radius.round,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.dark,
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  pinIdle: { width: 40, height: 40, backgroundColor: colors.white, borderColor: colors.green },
  pinSelected: { width: 54, height: 54, backgroundColor: colors.green, borderColor: colors.white },
  attribution: { fontSize: fontSize.xs, color: colors.textMuted },
  note: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
