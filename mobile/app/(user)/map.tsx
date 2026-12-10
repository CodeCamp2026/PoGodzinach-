import type { CameraRef, InitialViewState } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { getFacilities } from '@/api/facilities';
import type { Facility, FacilityType } from '@/api/types';
import {
  Badge,
  Button,
  colors,
  EmptyState,
  ErrorMessage,
  errorMessage,
  FacilityIcon,
  fontSize,
  Loading,
  radius,
  spacing,
} from '@/components/ui';
import { FacilityCard, facilityPlace } from '@/features/facilities/FacilityCard';
import {
  FacilityPin,
  initialMapView,
  MapAttribution,
  MapLibre,
  MapUnavailableNote,
  facilityLngLat,
  useGrayMapStyle,
} from '@/features/facilities/mapShared';
import { TypeFilterChips } from '@/features/facilities/TypeFilterChips';

function openFacility(id: string) {
  router.push(`/facility/${id}`);
}

export default function MapScreen() {
  const [type, setType] = useState<FacilityType | null>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (filter: FacilityType | null) => {
    setLoading(true);
    setError(null);
    try {
      setFacilities(await getFacilities({ type: filter ?? undefined }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(type);
  }, [load, type]);

  const props: ViewProps = { type, setType, facilities, loading, error, retry: () => load(type) };
  return MapLibre ? <FacilityMap {...props} /> : <ListFallback {...props} />;
}

type ViewProps = {
  type: FacilityType | null;
  setType: (type: FacilityType | null) => void;
  facilities: Facility[];
  loading: boolean;
  error: string | null;
  retry: () => void;
};

/** Expo Go (brak modułu natywnego MapLibre): chipy + lista obiektów w tym samym stylu. */
function ListFallback({ type, setType, facilities, loading, error, retry }: ViewProps) {
  return (
    <View style={styles.fallback}>
      <TypeFilterChips value={type} onChange={setType} />
      <View style={styles.fallbackBody}>
        <MapUnavailableNote />
        {loading ? (
          <Loading text="Ładowanie obiektów…" />
        ) : error ? (
          <ErrorMessage message={error} onRetry={retry} />
        ) : (
          <FlatList
            data={facilities}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <FacilityCard facility={item} onPress={() => openFacility(item.id)} />}
            contentContainerStyle={facilities.length === 0 ? styles.emptyList : styles.list}
            ListEmptyComponent={<EmptyState title={type ? 'Brak obiektów tego typu' : 'Brak obiektów do wyświetlenia'} />}
          />
        )}
      </View>
    </View>
  );
}

function FacilityMap({ type, setType, facilities, loading, error, retry }: ViewProps) {
  const mapStyle = useGrayMapStyle();
  const cameraRef = useRef<CameraRef>(null);
  const [selected, setSelected] = useState<Facility | null>(null);
  const [hasLocation, setHasLocation] = useState(false);
  // Kadr ustalany raz, po pierwszym pobraniu obiektów — wszystkie pinezki widoczne od startu.
  const [initialView, setInitialView] = useState<InitialViewState | null>(null);

  useEffect(() => {
    if (!loading && !initialView) setInitialView(initialMapView(facilities));
  }, [loading, facilities, initialView]);

  // Po zmianie filtra wybrany obiekt może zniknąć z mapy.
  useEffect(() => {
    setSelected((current) => (current && facilities.some((f) => f.id === current.id) ? current : null));
  }, [facilities]);

  // Lokalizacja jest opcjonalna. Przy starcie tylko kropka użytkownika (kadr zostaje na obiektach),
  // „moja okolica” przesuwa mapę. Komunikat o braku zgody — tylko po naciśnięciu przycisku.
  const locate = useCallback(async (userAction: boolean) => {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        if (userAction) Alert.alert('Brak dostępu do lokalizacji', 'Włącz lokalizację dla aplikacji w ustawieniach telefonu.');
        return;
      }
      setHasLocation(true);
      if (!userAction) return;
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      cameraRef.current?.easeTo({ center: [position.coords.longitude, position.coords.latitude], zoom: 14, duration: 800 });
    } catch {
      if (userAction) Alert.alert('Nie udało się ustalić lokalizacji', 'Spróbuj ponownie za chwilę.');
    }
  }, []);

  useEffect(() => {
    locate(false);
  }, [locate]);

  if (!MapLibre) return null;
  const { Map, Camera, Marker, UserLocation } = MapLibre;

  return (
    <View style={styles.container}>
      {mapStyle && initialView ? (
        <Map style={styles.map} mapStyle={mapStyle} attribution={false} logo={false} compass={false}>
          <Camera ref={cameraRef} initialViewState={initialView} />
          {hasLocation && <UserLocation />}
          {facilities.map((facility) => {
            const lngLat = facilityLngLat(facility);
            if (!lngLat) return null; // Obiekt bez współrzędnych jest tylko na liście.
            const isSelected = selected?.id === facility.id;
            return (
              <Marker
                key={facility.id}
                id={facility.id}
                lngLat={lngLat}
                anchor="center"
                onPress={() => setSelected(isSelected ? null : facility)}
              >
                <FacilityPin type={facility.type} selected={isSelected} />
              </Marker>
            );
          })}
        </Map>
      ) : (
        <View style={styles.map} />
      )}

      <View style={styles.chips}>
        <TypeFilterChips value={type} onChange={setType} />
      </View>

      {(loading || !mapStyle || !initialView) && (
        <View style={styles.overlay} pointerEvents="none">
          <Loading text="Ładowanie mapy…" />
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pokaż moją okolicę"
        onPress={() => locate(true)}
        style={({ pressed }) => [styles.locate, selected ? styles.locateAboveCard : styles.locateLow, pressed && styles.pressed]}
      >
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={colors.textMuted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M20 4L4 11l7 2 2 7z" />
        </Svg>
      </Pressable>

      {!loading && error && (
        <View style={styles.bottom}>
          <ErrorMessage message={error} onRetry={retry} />
        </View>
      )}

      {!loading && !error && facilities.length === 0 && (
        <View style={[styles.bottom, styles.card]}>
          <Text style={styles.info}>{type ? 'Brak obiektów tego typu.' : 'Brak obiektów do wyświetlenia.'}</Text>
        </View>
      )}

      {selected && <SelectedCard facility={selected} />}

      <View style={styles.attribution} pointerEvents="none">
        <MapAttribution />
      </View>
    </View>
  );
}

/** Karta wybranego obiektu na dole mapy. */
function SelectedCard({ facility }: { facility: Facility }) {
  return (
    <View style={[styles.bottom, styles.card]}>
      <View style={styles.cardTop}>
        <View style={styles.cardTitle}>
          <FacilityIcon type={facility.type} tile />
          <View style={styles.cardText}>
            <Text style={styles.name} numberOfLines={1}>
              {facility.name}
            </Text>
            <Text style={styles.place} numberOfLines={1}>
              {facilityPlace(facility)}
            </Text>
          </View>
        </View>
        <Badge label="0,00 zł" />
      </View>
      <Button title="Zobacz obiekt" onPress={() => openFacility(facility.id)} />
    </View>
  );
}

const CARD_BOTTOM = 28;
// Przycisk „moja okolica” nad kartą obiektu (karta ok. 150 px + odstęp), jak w projekcie.
const LOCATE_ABOVE_CARD = 196;

const shadow = {
  shadowColor: colors.dark,
  shadowOpacity: 0.08,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 2 },
  elevation: 4,
} as const;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.mapBg },
  map: { flex: 1, backgroundColor: colors.mapBg },
  chips: { position: 'absolute', top: 12, left: 0, right: 0 },
  overlay: { ...StyleSheet.absoluteFill, top: 60, backgroundColor: colors.mapBg },
  locate: {
    position: 'absolute',
    right: spacing.md,
    width: 48,
    height: 48,
    borderRadius: radius.round,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  locateLow: { bottom: CARD_BOTTOM },
  locateAboveCard: { bottom: LOCATE_ABOVE_CARD },
  pressed: { opacity: 0.7 },
  bottom: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: CARD_BOTTOM },
  card: {
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 12,
    ...shadow,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  cardTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardText: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontSize: fontSize.subtitle, fontWeight: '700', color: colors.text },
  place: { fontSize: fontSize.chip, color: colors.textMuted },
  info: { fontSize: fontSize.body, color: colors.textMuted, textAlign: 'center' },
  attribution: { position: 'absolute', left: spacing.sm, bottom: 6 },
  fallback: { flex: 1, backgroundColor: colors.bg, paddingTop: 12 },
  fallbackBody: { flex: 1, padding: spacing.md, gap: spacing.md },
  list: { gap: 10, paddingBottom: spacing.md },
  emptyList: { flexGrow: 1 },
});
