// Wspólna konfiguracja MapLibre (mapa obiektów i mapka w formularzu placówki).
// Importować tylko z komponentów ładowanych leniwie — biblioteka waży ~1 MB.
import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
// Jawny adres workera: domyślne `new URL(..., import.meta.url)` psuje się po pre-bundlingu Vite w trybie dev.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

setWorkerUrl(maplibreWorkerUrl);

// Kafelki OpenFreeMap — bez klucza API.
export const MAP_STYLES = {
  positron: { label: 'Jasna', url: 'https://tiles.openfreemap.org/styles/positron' },
  liberty: { label: 'Kolorowa', url: 'https://tiles.openfreemap.org/styles/liberty' },
} as const;

export type MapStyleId = keyof typeof MAP_STYLES;

export const POLAND_CENTER: [number, number] = [19.4, 52.1];
