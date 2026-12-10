import type { CameraRef } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { getFacilities } from '@/api/facilities';
import type { Facility } from '@/api/types';
import { colors, EmptyState, ErrorMessage, errorMessage, fontSize, Loading, radius, Screen, spacing } from '@/components/ui';
import { FacilityCard } from '@/features/facilities/FacilityCard';
import {
  FacilityPin,
  LUBLIN_CENTER,
  MAP_STYLE_URL,
  MapLibre,
  MapUnavailableNote,
} from '@/features/facilities/mapShared';

export default function MapScreen() {
  const cameraRef = useRef<CameraRef>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Facility | null>(null);
  const [hasLocation, setHasLocation] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setFacilities(await getFacilities());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Lokalizacja jest opcjonalna: brak zgody lub błąd → mapa zostaje na Lublinie, bez komunikatu.
  useEffect(() => {
    if (!MapLibre) return;
    (async () => {
      try {
        const { granted } = await Location.requestForegroundPermissionsAsync();
        if (!granted) return;
        setHasLocation(true);
        const position =
          (await Location.getLastKnownPositionAsync()) ??
          (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        cameraRef.current?.easeTo({
          center: [position.coords.longitude, position.coords.latitude],
          zoom: 13,
          duration: 800,
        });
      } catch {
        // celowo pomijamy — mapa działa bez lokalizacji
      }
    })();
  }, []);

  // Brak modułu natywnego (np. Expo Go) → lista obiektów zamiast mapy.
  if (!MapLibre) {
    return (
      <Screen>
        <MapUnavailableNote />
        {loading ? (
          <Loading text="Ładowanie obiektów…" />
        ) : error ? (
          <ErrorMessage message={error} onRetry={load} />
        ) : (
          <FlatList
            data={facilities}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <FacilityCard facility={item} onPress={() => router.push(`/facility/${item.id}`)} />
            )}
            contentContainerStyle={facilities.length === 0 ? styles.emptyList : styles.list}
            ListEmptyComponent={<EmptyState title="Brak obiektów do wyświetlenia." />}
          />
        )}
      </Screen>
    );
  }

  const { Map, Camera, Marker, UserLocation } = MapLibre;

  return (
    <View style={styles.container}>
      <Map style={styles.map} mapStyle={MAP_STYLE_URL}>
        <Camera ref={cameraRef} initialViewState={{ center: LUBLIN_CENTER, zoom: 12 }} />
        {hasLocation && <UserLocation />}
        {facilities.map((facility) => (
          <Marker
            key={facility.id}
            id={facility.id}
            lngLat={[facility.longitude, facility.latitude]}
            anchor="bottom"
            onPress={() => setSelected(facility)}
          >
            <FacilityPin selected={selected?.id === facility.id} />
          </Marker>
        ))}
      </Map>

      {loading && (
        <View style={styles.overlay}>
          <Loading text="Ładowanie obiektów…" />
        </View>
      )}

      {!loading && error && (
        <View style={styles.bottom}>
          <ErrorMessage message={error} onRetry={load} />
        </View>
      )}

      {!loading && !error && facilities.length === 0 && (
        <View style={styles.bottom}>
          <Text style={styles.info}>Brak obiektów do wyświetlenia.</Text>
        </View>
      )}

      {selected && (
        <View style={styles.bottom}>
          <Pressable accessibilityRole="button" onPress={() => setSelected(null)} style={styles.close}>
            <Text style={styles.closeText}>Zamknij</Text>
          </Pressable>
          <FacilityCard facility={selected} onPress={() => router.push(`/facility/${selected.id}`)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  map: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(245, 247, 250, 0.7)' },
  bottom: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.md, gap: spacing.xs },
  info: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: fontSize.md,
    color: colors.textMuted,
    textAlign: 'center',
  },
  close: {
    alignSelf: 'flex-end',
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  closeText: { fontSize: fontSize.sm, color: colors.primary, fontWeight: '600' },
  list: { gap: spacing.sm, paddingBottom: spacing.md },
  emptyList: { flexGrow: 1 },
});
