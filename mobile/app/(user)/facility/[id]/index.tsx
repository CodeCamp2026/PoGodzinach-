import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { getFacility } from '@/api/facilities';
import type { Facility } from '@/api/types';
import {
  Badge,
  Button,
  colors,
  ErrorMessage,
  errorMessage,
  FacilityIcon,
  fontSize,
  Loading,
  radius,
  Screen,
  spacing,
} from '@/components/ui';
import { FacilityPin, MapLibre, MapUnavailableNote, facilityLngLat, useGrayMapStyle } from '@/features/facilities/mapShared';
import { openOnce } from '@/features/facilities/openOnce';
import { facilityTypeLabel } from '@/features/facilities/typeLabels';

export default function FacilityDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [facility, setFacility] = useState<Facility | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setFacility(await getFacility(id));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Screen scroll={!!facility && !loading && !error} contentStyle={styles.content}>
      <Stack.Screen options={{ title: 'Obiekt' }} />
      {loading ? (
        <Loading />
      ) : error || !facility ? (
        <ErrorMessage message={error ?? 'Nie znaleziono obiektu.'} onRetry={load} />
      ) : (
        <>
          {MapLibre ? <MiniMap facility={facility} /> : <MapUnavailableNote />}

          <View style={styles.title}>
            <Text style={styles.name}>{facility.name}</Text>
            {facility.schoolName ? <Text style={styles.school}>{facility.schoolName}</Text> : null}
          </View>

          <View style={styles.badges}>
            <Badge
              tone="gray"
              label={facilityTypeLabel(facility.type)}
              icon={<FacilityIcon type={facility.type} size={20} />}
            />
            {facility.capacity != null && facility.capacity > 0 ? (
              <Badge tone="gray" label={`do ${facility.capacity} osób`} />
            ) : null}
            <Badge label="0,00 zł" />
          </View>

          {facility.description ? <Text style={styles.description}>{facility.description}</Text> : null}

          {facility.address ? (
            <View style={styles.info}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.textMuted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
                <Circle cx="12" cy="10" r="2.4" />
              </Svg>
              <Text style={styles.infoText}>{facility.address}</Text>
            </View>
          ) : null}

          <Button
            title="Zarezerwuj termin"
            onPress={() => openOnce(`/facility/${facility.id}/book`)}
            style={styles.book}
          />
        </>
      )}
    </Screen>
  );
}

/** Minimapa 150 px z jedną pinezką; bez przesuwania i zoomu. */
function MiniMap({ facility }: { facility: Facility }) {
  const mapStyle = useGrayMapStyle();
  const lngLat = facilityLngLat(facility);
  if (!MapLibre || !lngLat) return null;
  const { Map, Camera, Marker } = MapLibre;

  return (
    <View style={styles.mapBox} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {mapStyle && (
        <Map
          style={styles.map}
          mapStyle={mapStyle}
          attribution={false}
          logo={false}
          compass={false}
          dragPan={false}
          touchZoom={false}
          doubleTapZoom={false}
          touchRotate={false}
          touchPitch={false}
        >
          <Camera initialViewState={{ center: lngLat, zoom: 15 }} />
          <Marker lngLat={lngLat} anchor="center">
            <FacilityPin type={facility.type} selected />
          </Marker>
        </Map>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, flexGrow: 1 },
  mapBox: {
    height: 150,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.mapBg,
    overflow: 'hidden',
  },
  map: { flex: 1 },
  title: { gap: 6 },
  school: { fontSize: fontSize.body, color: colors.textMuted },
  name: { fontSize: fontSize.xl, fontWeight: '700', letterSpacing: -0.5, color: colors.text },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  description: { fontSize: fontSize.body, lineHeight: 22, color: colors.text },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  infoText: { flex: 1, fontSize: fontSize.body, color: colors.text },
  book: { marginTop: 'auto', minHeight: 52 },
});
