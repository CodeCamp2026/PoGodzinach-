// Strona HTML z mapą Leaflet + kafelki OpenStreetMap, wyświetlana w WebView.
// Działa w Expo Go (react-native-webview jest w Expo Go) i w dev buildzie — bez klucza API.
// Do strony trafiają tylko id, współrzędne i typ obiektu (bez nazw), więc nie ma tu treści od użytkownika.

import { colors } from '@/components/ui/theme';

export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const LEAFLET_VERSION = '1.9.4';

/** Emoji typu obiektu na pinezce (PITCH, POOL, GYM, COURT, HALL, inne). */
export const PIN_EMOJI: Record<string, string> = {
  PITCH: '⚽',
  POOL: '🏊',
  GYM: '🏋️',
  COURT: '🏀',
  HALL: '🏐',
};

export type OsmMarker = { id: string; lat: number; lng: number; type: string };

/** Początkowy kadr: środek + zoom albo prostokąt obejmujący pinezki (z marginesami pod UI). */
export type OsmView =
  | { center: { lat: number; lng: number }; zoom: number }
  | {
      bounds: { south: number; west: number; north: number; east: number };
      padding: { top: number; bottom: number; left: number; right: number };
    };

/** Stan wysyłany z aplikacji do strony. `viewKey` zmienia się tylko, gdy kadr ma zostać ustawiony od nowa. */
export type OsmState = {
  markers: OsmMarker[];
  selectedId: string | null;
  view: OsmView | null;
  viewKey: number;
  user: { lat: number; lng: number } | null;
};

/** Wiadomości ze strony do aplikacji. */
export type OsmMessage = { type: 'ready' } | { type: 'select'; id: string } | { type: 'tapMap' } | { type: 'error'; message: string };

export function buildOsmMapHtml(options: { interactive: boolean }): string {
  const interactive = options.interactive ? 'true' : 'false';
  const emoji = JSON.stringify(PIN_EMOJI);
  return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${colors.mapBg}; }
  /* Szara mapa jak w projekcie; pinezki zostają kolorowe. */
  .leaflet-tile-pane { filter: grayscale(1) contrast(0.92) brightness(1.06); }
  .leaflet-control-attribution { font-size: 10px; }
  .pin { display: flex; align-items: center; justify-content: center; border-radius: 50%;
         box-sizing: border-box; box-shadow: 0 2px 4px rgba(28,29,31,.25); line-height: 1; }
  .pin-idle { width: 40px; height: 40px; background: ${colors.white}; border: 3px solid ${colors.green}; font-size: 20px; }
  .pin-selected { width: 54px; height: 54px; background: ${colors.green}; border: 3px solid ${colors.white}; font-size: 28px; }
  .user-dot { width: 16px; height: 16px; border-radius: 50%; background: #2F80ED; border: 3px solid #fff;
              box-shadow: 0 0 0 6px rgba(47,128,237,.2); box-sizing: border-box; }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js"></script>
<script>
(function () {
  var RN = window.ReactNativeWebView;
  function send(msg) { if (RN) RN.postMessage(JSON.stringify(msg)); }
  if (!window.L) { send({ type: 'error', message: 'Nie udało się załadować biblioteki mapy (brak internetu?)' }); return; }

  var interactive = ${interactive};
  var EMOJI = ${emoji};
  var map = L.map('map', {
    zoomControl: false,
    attributionControl: true,
    dragging: interactive,
    touchZoom: interactive,
    doubleClickZoom: interactive,
    scrollWheelZoom: interactive,
    boxZoom: false,
    keyboard: false,
    tap: interactive
  }).setView([51.2465, 22.5684], 12);
  map.attributionControl.setPrefix(false);
  L.tileLayer('${OSM_TILE_URL}', {
    maxZoom: 19,
    attribution: '© OpenStreetMap'
  }).addTo(map);

  var layer = L.layerGroup().addTo(map);
  var userMarker = null;
  var lastViewKey = null;

  function icon(type, selected) {
    var size = selected ? 54 : 40;
    return L.divIcon({
      className: '',
      html: '<div class="pin ' + (selected ? 'pin-selected' : 'pin-idle') + '">' + (EMOJI[type] || '🏟️') + '</div>',
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2]
    });
  }

  function applyView(view) {
    if (!view) return;
    if (view.center) { map.setView([view.center.lat, view.center.lng], view.zoom); return; }
    var b = view.bounds, p = view.padding;
    map.fitBounds([[b.south, b.west], [b.north, b.east]], {
      paddingTopLeft: [p.left, p.top], paddingBottomRight: [p.right, p.bottom], maxZoom: 16
    });
  }

  window.pgd = {
    update: function (state) {
      layer.clearLayers();
      state.markers.forEach(function (m) {
        var selected = m.id === state.selectedId;
        var marker = L.marker([m.lat, m.lng], {
          icon: icon(m.type, selected), zIndexOffset: selected ? 1000 : 0, interactive: interactive, keyboard: false
        });
        if (interactive) marker.on('click', function (e) { L.DomEvent.stopPropagation(e); send({ type: 'select', id: m.id }); });
        layer.addLayer(marker);
      });
      if (state.user) {
        var ll = [state.user.lat, state.user.lng];
        if (!userMarker) userMarker = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false }).addTo(map);
        else userMarker.setLatLng(ll);
      }
      if (state.view && state.viewKey !== lastViewKey) { lastViewKey = state.viewKey; applyView(state.view); }
    },
    flyTo: function (lat, lng, zoom) { map.flyTo([lat, lng], zoom, { duration: 0.8 }); }
  };

  if (interactive) map.on('click', function () { send({ type: 'tapMap' }); });
  send({ type: 'ready' });
})();
</script>
</body>
</html>`;
}
