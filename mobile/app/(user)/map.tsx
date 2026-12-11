import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Facility, FacilityType } from '@/api/types';
import { Badge, Button, colors, ErrorMessage, FacilityIcon, fontSize, Loading, radius, spacing } from '@/components/ui';
import { FacilityCard, facilityPlace } from '@/features/facilities/FacilityCard';
import { facilityMarkers, initialMapView } from '@/features/facilities/mapShared';
import type { OsmView } from '@/features/facilities/osmMapHtml';
import { OsmMap, type OsmMapHandle } from '@/features/facilities/OsmMap';
import { openOnce } from '@/features/facilities/openOnce';
import { TypeFilterChips } from '@/features/facilities/TypeFilterChips';
import { useFacilities } from '@/features/facilities/useFacilities';

function openFacility(id: string) {
  openOnce(`/facility/${id}`);
}

export default function MapScreen() {
  const [type, setType] = useState<FacilityType | null>(null);
  const { facilities, loading, error, retry } = useFacilities(type);

  const props: ViewProps = { type, setType, facilities, loading, error, retry };
  return <FacilityMap {...props} />;
}

type ViewProps = {
  type: FacilityType | null;
  setType: (type: FacilityType | null) => void;
  facilities: Facility[];
  loading: boolean;
  error: string | null;
  retry: () => void;
};

function FacilityMap({ type, setType, facilities, loading, error, retry }: ViewProps) {
  const mapRef = useRef<OsmMapHandle>(null);
  const [selected, setSelected] = useState<Facility | null>(null);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  // Kadr ustalany raz, po pierwszym pobraniu obiektów — wszystkie pinezki widoczne od startu.
  const [initialView, setInitialView] = useState<OsmView | null>(null);
  const markers = useMemo(() => facilityMarkers(facilities), [facilities]);

  // Tylko po udanym pobraniu — po błędzie i „Spróbuj ponownie” kadr nadal obejmie obiekty.
  useEffect(() => {
    if (!loading && !error && !initialView) setInitialView(initialMapView(facilities));
  }, [loading, error, facilities, initialView]);

  // Po zmianie filtra lub odświeżeniu: aktualne dane wybranego obiektu albo zamknięcie karty, gdy zniknął.
  useEffect(() => {
    setSelected((current) => (current ? (facilities.find((f) => f.id === current.id) ?? null) : null));
  }, [facilities]);

  const showError = !loading && !!error;
  const showEmpty = !loading && !error && facilities.length === 0;
  const showCard = !!selected && !showError;

  // Lokalizacja jest opcjonalna. Przy starcie tylko kropka użytkownika (kadr zostaje na obiektach),
  // „moja okolica” przesuwa mapę. Komunikat o braku zgody — tylko po naciśnięciu przycisku.
  const locate = useCallback(async (userAction: boolean) => {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        if (userAction) Alert.alert('Brak dostępu do lokalizacji', 'Włącz lokalizację dla aplikacji w ustawieniach telefonu.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const pos = { lat: position.coords.latitude, lng: position.coords.longitude };
      setUserPos(pos);
      if (userAction) mapRef.current?.flyTo(pos.lat, pos.lng, 14);
    } catch {
      if (userAction) Alert.alert('Nie udało się ustalić lokalizacji', 'Spróbuj ponownie za chwilę.');
    }
  }, []);

  useEffect(() => {
    locate(false);
  }, [locate]);

  return (
    <View style={styles.container}>
      <OsmMap
        ref={mapRef}
        style={styles.map}
        markers={markers}
        selectedId={selected?.id ?? null}
        view={initialView}
        user={userPos}
        onSelect={(id) => setSelected((current) => (current?.id === id ? null : (facilities.find((f) => f.id === id) ?? null)))}
        onTapMap={() => setSelected(null)}
      />

      <View style={styles.chips}>
        <TypeFilterChips value={type} onChange={setType} />
      </View>

      {(loading || (!initialView && !error)) && (
        <View style={styles.overlay} pointerEvents="none">
          <Loading text="Ładowanie mapy…" />
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pokaż moją okolicę"
        onPress={() => locate(true)}
        style={({ pressed }) => [styles.locate, showCard || showError || showEmpty ? styles.locateAboveCard : styles.locateLow, pressed && styles.pressed]}
      >
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={colors.textMuted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M20 4L4 11l7 2 2 7z" />
        </Svg>
      </Pressable>

      {showError && error && (
        <View style={styles.bottom}>
          <ErrorMessage message={error} onRetry={retry} />
        </View>
      )}

      {showEmpty && (
        <View style={[styles.bottom, styles.card]}>
          <Text style={styles.info}>{type ? 'Brak obiektów tego typu.' : 'Brak obiektów do wyświetlenia.'}</Text>
        </View>
      )}

      {showCard && selected && <SelectedCard facility={selected} />}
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
});
