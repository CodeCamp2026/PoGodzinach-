import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { colors, fontSize, spacing } from '@/components/ui';
import { buildOsmMapHtml, type OsmMarker, type OsmMessage, type OsmState, type OsmView } from './osmMapHtml';

export type OsmMapHandle = { flyTo: (lat: number, lng: number, zoom: number) => void };

type Props = {
  markers: OsmMarker[];
  selectedId?: string | null;
  /** Kadr startowy; zmiana `viewKey` ustawia go ponownie. */
  view: OsmView | null;
  viewKey?: number;
  user?: { lat: number; lng: number } | null;
  /** false: minimapa bez przesuwania/zoomu i bez dotyku pinezek. */
  interactive?: boolean;
  onSelect?: (id: string) => void;
  onTapMap?: () => void;
  style?: StyleProp<ViewStyle>;
};

// Referer dla kafelków OSM (zasady tile.openstreetmap.org wymagają identyfikacji aplikacji).
const BASE_URL = 'https://pogodzinach.app/';

/** Mapa OpenStreetMap (Leaflet w WebView). Działa w Expo Go. */
export const OsmMap = forwardRef<OsmMapHandle, Props>(function OsmMap(
  { markers, selectedId = null, view, viewKey = 0, user = null, interactive = true, onSelect, onTapMap, style },
  ref,
) {
  const webRef = useRef<ComponentRef<typeof WebView>>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const html = useMemo(() => buildOsmMapHtml({ interactive }), [interactive]);

  const inject = useCallback((js: string) => webRef.current?.injectJavaScript(`try{${js}}catch(e){};true;`), []);

  useEffect(() => {
    if (!ready) return;
    const state: OsmState = { markers, selectedId, view, viewKey, user };
    inject(`window.pgd && window.pgd.update(${JSON.stringify(state)});`);
  }, [ready, markers, selectedId, view, viewKey, user, inject]);

  useImperativeHandle(
    ref,
    () => ({
      flyTo: (lat, lng, zoom) => inject(`window.pgd && window.pgd.flyTo(${Number(lat)},${Number(lng)},${Number(zoom)});`),
    }),
    [inject],
  );

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      let msg: OsmMessage;
      try {
        msg = JSON.parse(event.nativeEvent.data) as OsmMessage;
      } catch {
        return;
      }
      if (msg.type === 'ready') {
        setFailed(null);
        setReady(true);
      } else if (msg.type === 'select') onSelect?.(msg.id);
      else if (msg.type === 'tapMap') onTapMap?.();
      else if (msg.type === 'error') setFailed(msg.message);
    },
    [onSelect, onTapMap],
  );

  return (
    <View style={[styles.box, style]} pointerEvents={interactive ? 'auto' : 'none'}>
      <WebView
        ref={webRef}
        source={{ html, baseUrl: BASE_URL }}
        originWhitelist={['*']}
        onMessage={onMessage}
        onLoadStart={() => setReady(false)}
        onError={() => setFailed('Nie udało się załadować mapy.')}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        style={styles.web}
      />
      {failed ? (
        <View style={styles.failed} pointerEvents="none">
          <Text style={styles.failedText}>{failed}</Text>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  box: { flex: 1, backgroundColor: colors.mapBg, overflow: 'hidden' },
  web: { flex: 1, backgroundColor: colors.mapBg },
  failed: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: spacing.md },
  failedText: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'center' },
});
