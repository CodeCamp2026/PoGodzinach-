import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getFacility } from '@/api/facilities';
import type { Facility } from '@/api/types';
import { Button, colors, ErrorMessage, errorMessage, fontSize, Loading, radius, Screen, spacing } from '@/components/ui';
import { FacilityPin, MapLibre, MapUnavailableNote, useGrayMapStyle } from '@/features/facilities/mapShared';
import { FACILITY_TYPE_LABELS } from '@/features/facilities/typeLabels';

export default function FacilityDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mapStyle = useGrayMapStyle();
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

  if (loading) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Obiekt' }} />
        <Loading />
      </Screen>
    );
  }

  if (error || !facility) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Obiekt' }} />
        <ErrorMessage message={error ?? 'Nie znaleziono obiektu.'} onRetry={load} />
      </Screen>
    );
  }

  const lngLat: [number, number] = [facility.longitude, facility.latitude];

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: facility.name }} />

      <View style={styles.header}>
        <Text style={styles.name}>{facility.name}</Text>
        <Text style={styles.type}>{FACILITY_TYPE_LABELS[facility.type]}</Text>
      </View>

      {facility.description && <Text style={styles.description}>{facility.description}</Text>}

      <View style={styles.info}>
        <Row label="Adres" value={facility.address ?? 'Adres szkoły'} />
        <Row label="Pojemność" value={facility.capacity !== null ? `${facility.capacity} os.` : 'Brak danych'} />
        <Row label="Cena" value="0,00 zł" />
      </View>

      {MapLibre ? (
        <View style={styles.mapBox}>
          <MapLibre.Map
            style={styles.map}
            mapStyle={mapStyle ?? ''}
            dragPan={false}
            touchZoom={false}
            doubleTapZoom={false}
            touchRotate={false}
            touchPitch={false}
          >
            <MapLibre.Camera initialViewState={{ center: lngLat, zoom: 15 }} />
            <MapLibre.Marker lngLat={lngLat} anchor="bottom">
              <FacilityPin type={facility.type} selected />
            </MapLibre.Marker>
          </MapLibre.Map>
        </View>
      ) : (
        <MapUnavailableNote />
      )}

      <Button title="Zarezerwuj termin" onPress={() => router.push(`/facility/${facility.id}/book`)} />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  name: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  type: { fontSize: fontSize.md, fontWeight: '600', color: colors.primary },
  description: { fontSize: fontSize.md, color: colors.text },
  info: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  label: { fontSize: fontSize.md, color: colors.textMuted },
  value: { flexShrink: 1, fontSize: fontSize.md, color: colors.text, textAlign: 'right' },
  mapBox: { height: 180, borderRadius: radius.md, overflow: 'hidden' },
  map: { flex: 1 },
});
