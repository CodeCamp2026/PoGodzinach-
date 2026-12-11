import { Map as MapLibreMap, Marker, NavigationControl } from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import { roundCoordinate } from '../../lib/geocode';
import { MAP_STYLES, POLAND_CENTER } from '../../lib/maplibre';

// Mała mapa w formularzu placówki: pinezka w znalezionym punkcie. Pinezkę można przeciągnąć,
// a kliknięcie w mapę przenosi ją w nowe miejsce — na wypadek, gdy wyszukiwarka trafiła obok.
// Ładowana leniwie (React.lazy), żeby MapLibre nie trafiło do głównego pakietu.

export interface Point {
  latitude: number;
  longitude: number;
}

export default function LocationMap({ value, onChange }: { value: Point | null; onChange: (p: Point) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current) return;
    const map = new MapLibreMap({
      container: containerRef.current,
      style: MAP_STYLES.liberty.url,
      center: value ? [value.longitude, value.latitude] : POLAND_CENTER,
      zoom: value ? 16 : 5,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    const emit = (lng: number, lat: number) => onChangeRef.current({ latitude: roundCoordinate(lat), longitude: roundCoordinate(lng) });
    map.on('click', (e) => emit(e.lngLat.lng, e.lngLat.lat));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Mapa tworzona raz; zmiany punktu obsługuje efekt poniżej.
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!value) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    const lngLat: [number, number] = [value.longitude, value.latitude];
    if (!markerRef.current) {
      const marker = new Marker({ color: '#8dc63f', draggable: true }).setLngLat(lngLat).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLngLat();
        onChangeRef.current({ latitude: roundCoordinate(p.lat), longitude: roundCoordinate(p.lng) });
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat(lngLat);
    }
    // Przybliż do punktu, jeśli jest poza widokiem albo mapa pokazuje całą Polskę.
    if (map.getZoom() < 14 || !map.getBounds().contains(lngLat)) {
      map.flyTo({ center: lngLat, zoom: Math.max(map.getZoom(), 16), duration: 700 });
    }
  }, [value?.latitude, value?.longitude]);

  return <div ref={containerRef} className="location-map" />;
}
