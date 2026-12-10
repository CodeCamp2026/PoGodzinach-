import { FullscreenControl, LngLatBounds, Map as MapLibreMap, Marker, NavigationControl, Popup } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { layoutFacilities, schoolPosition, type LngLat, type PlacedFacility } from '../../lib/mapLayout';
import { MAP_STYLES, POLAND_CENTER, type MapStyleId as StyleId } from '../../lib/maplibre';
import { useLoad } from '../../lib/useLoad';
import type { Facility, FacilityType, School } from '../../types';
import { FACILITY_TYPE_LABELS } from './FacilitiesSection';

// Mapa MOSiR: wszystkie placówki i ich aktywne obiekty sportowe (kafelki OpenFreeMap, renderer MapLibre).
// Nieaktywne obiekty nie są pokazywane — zgodnie z komunikatem przy dezaktywacji („zniknie z mapy”).

const FACILITY_TYPE_STYLE: Record<FacilityType, { color: string; icon: string }> = {
  PITCH: { color: '#16a34a', icon: '⚽' },
  POOL: { color: '#0284c7', icon: '🏊' },
  GYM: { color: '#ea580c', icon: '🏋️' },
  COURT: { color: '#9333ea', icon: '🎾' },
  OTHER: { color: '#64748b', icon: '📍' },
};

const SCHOOL_PIN_HEIGHT = 40;

type Selection = { kind: 'school' | 'facility'; id: string; fly: boolean };
const markerKey = (kind: Selection['kind'], id: string) => `${kind}:${id}`;

function pluralObjects(n: number) {
  if (n === 1) return '1 obiekt';
  const lastTwo = n % 100;
  const last = n % 10;
  return `${n} ${last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'obiekty' : 'obiektów'}`;
}

export default function MapSection() {
  const load = useLoad(() => Promise.all([api.listSchools(), api.listAllFacilities()]), []);
  const [schools, allFacilities] = load.data ?? [[], []];
  const facilities = useMemo(() => allFacilities.filter((f) => f.isActive), [allFacilities]);
  const placed = useMemo(() => layoutFacilities(facilities, schools), [facilities, schools]);

  const [hiddenTypes, setHiddenTypes] = useState<Set<FacilityType>>(new Set());
  const [styleId, setStyleId] = useState<StyleId>('positron');
  const [selected, setSelected] = useState<Selection | null>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [popupEl, setPopupEl] = useState<HTMLElement | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const markerEls = useRef(new Map<string, HTMLElement>());
  const fitted = useRef(false);
  const flown = useRef<Selection | null>(null); // ruch kamery tylko raz na wybór (nie przy zmianie filtra)
  const initialStyle = useRef(styleId);

  const visiblePlaced = useMemo(() => placed.filter((p) => !hiddenTypes.has(p.facility.type)), [placed, hiddenTypes]);
  const placedById = useMemo(() => new Map(placed.map((p) => [p.facility.id, p])), [placed]);
  const schoolById = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);
  const typeCounts = useMemo(() => {
    const counts = Object.fromEntries(Object.keys(FACILITY_TYPE_LABELS).map((t) => [t, 0])) as Record<FacilityType, number>;
    for (const f of facilities) counts[f.type]++;
    return counts;
  }, [facilities]);

  // Mapa tworzona raz na montowanie komponentu.
  useEffect(() => {
    if (!containerRef.current) return;
    const instance = new MapLibreMap({
      container: containerRef.current,
      style: MAP_STYLES[initialStyle.current].url,
      center: POLAND_CENTER,
      zoom: 5.5,
      attributionControl: { compact: true },
    });
    instance.addControl(new NavigationControl({ visualizePitch: false }), 'top-right');
    instance.addControl(new FullscreenControl(), 'top-right');
    setMap(instance);
    return () => {
      instance.remove();
      setMap(null);
    };
  }, []);

  useEffect(() => {
    if (map && styleId !== initialStyle.current) {
      initialStyle.current = styleId;
      map.setStyle(MAP_STYLES[styleId].url);
    }
  }, [map, styleId]);

  // Znaczniki HTML: pinezka dla szkoły, kolorowe kółko dla obiektu.
  useEffect(() => {
    if (!map) return;
    const markers: Marker[] = [];
    const els = markerEls.current;
    els.clear();

    const add = (key: string, el: HTMLElement, position: LngLat, options: { anchor: 'bottom' | 'center'; offset?: [number, number] }, select: Selection) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setSelected(select);
      });
      els.set(key, el);
      markers.push(new Marker({ element: el, ...options }).setLngLat(position).addTo(map));
    };

    for (const p of visiblePlaced) {
      const { color, icon } = FACILITY_TYPE_STYLE[p.facility.type];
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'map-pin-facility';
      el.style.setProperty('--pin-color', color);
      el.textContent = icon;
      el.title = `${p.facility.name} · ${FACILITY_TYPE_LABELS[p.facility.type]}`;
      el.setAttribute('aria-label', el.title);
      add(markerKey('facility', p.facility.id), el, p, { anchor: 'center', offset: p.offset }, { kind: 'facility', id: p.facility.id, fly: false });
    }

    for (const s of schools) {
      const position = schoolPosition(s);
      if (!position) continue;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'map-pin-school';
      el.title = s.name;
      el.setAttribute('aria-label', `Placówka: ${s.name}`);
      // Element główny przesuwa MapLibre (transform), więc kształt pinezki obracamy w środku.
      const shape = document.createElement('span');
      shape.className = 'map-pin-shape';
      const count = document.createElement('span');
      count.textContent = String(facilities.filter((f) => f.schoolId === s.id).length);
      shape.append(count);
      el.append(shape);
      add(markerKey('school', s.id), el, position, { anchor: 'bottom' }, { kind: 'school', id: s.id, fly: false });
    }

    return () => markers.forEach((m) => m.remove());
  }, [map, schools, facilities, visiblePlaced]);

  // Dopasowanie widoku do wszystkich punktów; zwraca false, gdy nie ma czego pokazać.
  function fitAll(instance: MapLibreMap, duration: number) {
    const points = [...schools.map(schoolPosition).filter((p): p is LngLat => p !== null), ...placed];
    if (points.length === 0) return false;
    if (points.length === 1) {
      instance.easeTo({ center: points[0], zoom: 15, duration });
      return true;
    }
    const bounds = points.reduce((b, p) => b.extend(p), new LngLatBounds(points[0], points[0]));
    instance.fitBounds(bounds, { padding: { top: 90, bottom: 70, left: 60, right: 60 }, maxZoom: 15, duration });
    return true;
  }

  // Po pierwszym wczytaniu danych pokaż wszystkie punkty.
  useEffect(() => {
    if (map && load.data && !fitted.current) fitted.current = fitAll(map, 0);
  }, [map, load.data, placed]);

  // Podświetlenie zaznaczonego znacznika i wpisu na liście.
  useEffect(() => {
    const key = selected ? markerKey(selected.kind, selected.id) : null;
    for (const [k, el] of markerEls.current) el.classList.toggle('is-selected', k === key);
    if (key && !selected?.fly) {
      listRef.current?.querySelector(`[data-key="${key}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selected, visiblePlaced, schools]);

  const target = useMemo(() => {
    if (!selected) return null;
    if (selected.kind === 'school') {
      const school = schoolById.get(selected.id);
      const position = school && schoolPosition(school);
      return position ? { position, offset: [0, -SCHOOL_PIN_HEIGHT - 4] as [number, number] } : null;
    }
    const p = placedById.get(selected.id);
    if (!p || hiddenTypes.has(p.facility.type)) return null;
    return { position: { lng: p.lng, lat: p.lat }, offset: [p.offset[0], p.offset[1] - 18] as [number, number] };
  }, [selected, schoolById, placedById, hiddenTypes]);

  // Dymek ze szczegółami; treść renderuje React przez portal (działają w nim linki routera).
  useEffect(() => {
    if (!map || !target) return;
    // Z listy: przelot i przybliżenie; ze znacznika: tylko przesunięcie, żeby dymek nie wystawał poza mapę.
    if (selected && flown.current !== selected) {
      flown.current = selected;
      if (selected.fly) {
        map.flyTo({ center: target.position, zoom: Math.max(map.getZoom(), 15), offset: [0, 90], duration: 900 });
      } else {
        map.easeTo({ center: target.position, offset: [0, 90], duration: 500 });
      }
    }
    const el = document.createElement('div');
    const popup = new Popup({ anchor: 'bottom', offset: target.offset, maxWidth: '300px', className: 'map-popup', focusAfterOpen: false })
      .setLngLat(target.position)
      .setDOMContent(el)
      .addTo(map);
    const onClose = () => setSelected(null);
    popup.on('close', onClose);
    setPopupEl(el);
    return () => {
      popup.off('close', onClose);
      popup.remove();
      setPopupEl(null);
    };
  }, [map, target, selected]);

  function toggleType(type: FacilityType) {
    setHiddenTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }

  function showAll() {
    setSelected(null);
    setHiddenTypes(new Set());
    if (map) fitAll(map, 700);
  }

  const located = schools.filter((s) => schoolPosition(s)).length;

  return (
    <section>
      <div className="section-header">
        <h2>Mapa obiektów</h2>
        {load.data && (
          <span className="muted small">
            {located} z {schools.length} placówek na mapie · {pluralObjects(placed.length)} sportowych
          </span>
        )}
      </div>

      <ErrorBox message={load.error} />

      <div className="map-card">
        <aside className="map-sidebar" ref={listRef}>
          {load.loading && !load.data && <p className="muted map-sidebar-empty">Ładowanie…</p>}
          {load.data && schools.length === 0 && <p className="muted map-sidebar-empty">Brak placówek.</p>}
          {schools.map((s) => (
            <SchoolListItem
              key={s.id}
              school={s}
              facilities={facilities.filter((f) => f.schoolId === s.id)}
              placedById={placedById}
              hiddenTypes={hiddenTypes}
              selected={selected}
              onSelect={(kind, id) => setSelected({ kind, id, fly: true })}
            />
          ))}
        </aside>

        <div className="map-stage">
          <div ref={containerRef} className="map-canvas" />

          <div className="map-overlay map-overlay-top">
            <div className="map-chips" role="group" aria-label="Filtr typów obiektów">
              {(Object.keys(FACILITY_TYPE_LABELS) as FacilityType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  className={hiddenTypes.has(type) ? 'map-chip is-off' : 'map-chip'}
                  style={{ '--pin-color': FACILITY_TYPE_STYLE[type].color } as CSSProperties}
                  aria-pressed={!hiddenTypes.has(type)}
                  onClick={() => toggleType(type)}
                >
                  <span className="map-chip-icon">{FACILITY_TYPE_STYLE[type].icon}</span>
                  {FACILITY_TYPE_LABELS[type]}
                  <span className="map-chip-count">{typeCounts[type]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="map-overlay map-overlay-bottom">
            <div className="map-segmented" role="group" aria-label="Styl mapy">
              {(Object.keys(MAP_STYLES) as StyleId[]).map((id) => (
                <button key={id} type="button" className={id === styleId ? 'is-active' : ''} onClick={() => setStyleId(id)}>
                  {MAP_STYLES[id].label}
                </button>
              ))}
            </div>
            <button type="button" className="map-fit" onClick={showAll}>
              Pokaż wszystko
            </button>
          </div>
        </div>
      </div>

      {popupEl &&
        selected &&
        createPortal(
          selected.kind === 'school' ? (
            <SchoolPopup school={schoolById.get(selected.id)} facilities={facilities.filter((f) => f.schoolId === selected.id)} />
          ) : (
            <FacilityPopup placed={placedById.get(selected.id)} schoolById={schoolById} />
          ),
          popupEl,
        )}
    </section>
  );
}

function SchoolListItem({
  school,
  facilities,
  placedById,
  hiddenTypes,
  selected,
  onSelect,
}: {
  school: School;
  facilities: Facility[];
  placedById: Map<string, PlacedFacility>;
  hiddenTypes: Set<FacilityType>;
  selected: Selection | null;
  onSelect: (kind: Selection['kind'], id: string) => void;
}) {
  const hasLocation = schoolPosition(school) !== null;
  const isSelected = (kind: Selection['kind'], id: string) => selected?.kind === kind && selected.id === id;

  return (
    <div className="map-school">
      <button
        type="button"
        data-key={markerKey('school', school.id)}
        className={isSelected('school', school.id) ? 'map-school-head is-selected' : 'map-school-head'}
        onClick={() => onSelect('school', school.id)}
        disabled={!hasLocation}
      >
        <span className="map-school-dot" aria-hidden="true" />
        <span className="map-school-text">
          <strong>{school.name}</strong>
          <small>{hasLocation ? school.address : 'Brak współrzędnych — uzupełnij w „Placówki”'}</small>
        </span>
        <span className="map-count">{facilities.length}</span>
      </button>
      {facilities.length > 0 && (
        <ul className="map-facility-list">
          {facilities.map((f) => {
            const onMap = placedById.has(f.id);
            const hidden = hiddenTypes.has(f.type);
            return (
              <li key={f.id}>
                <button
                  type="button"
                  data-key={markerKey('facility', f.id)}
                  className={isSelected('facility', f.id) ? 'map-facility is-selected' : 'map-facility'}
                  style={{ '--pin-color': FACILITY_TYPE_STYLE[f.type].color } as CSSProperties}
                  onClick={() => onSelect('facility', f.id)}
                  disabled={!onMap || hidden}
                  title={hidden ? 'Typ ukryty filtrem' : undefined}
                >
                  <span className="map-facility-icon">{FACILITY_TYPE_STYLE[f.type].icon}</span>
                  <span className="map-facility-name">{f.name}</span>
                  <small>{onMap ? FACILITY_TYPE_LABELS[f.type] : 'bez lokalizacji'}</small>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function SchoolPopup({ school, facilities }: { school: School | undefined; facilities: Facility[] }) {
  if (!school) return null;
  return (
    <div className="popup-body">
      <span className="popup-kicker">Placówka</span>
      <h4>{school.name}</h4>
      <p className="muted small">{school.address}</p>
      {facilities.length > 0 ? (
        <ul className="popup-tags">
          {facilities.map((f) => (
            <li key={f.id} style={{ '--pin-color': FACILITY_TYPE_STYLE[f.type].color } as CSSProperties}>
              {FACILITY_TYPE_STYLE[f.type].icon} {f.name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">Brak aktywnych obiektów.</p>
      )}
      <Link className="btn-nav popup-action" to={`/mosir/schools/${school.id}`}>
        Zarządzaj placówką
      </Link>
    </div>
  );
}

function FacilityPopup({ placed, schoolById }: { placed: PlacedFacility | undefined; schoolById: Map<string, School> }) {
  if (!placed) return null;
  const { facility } = placed;
  const school = schoolById.get(facility.schoolId);
  const { color, icon } = FACILITY_TYPE_STYLE[facility.type];
  return (
    <div className="popup-body">
      <span className="popup-kicker" style={{ color }}>
        {icon} {FACILITY_TYPE_LABELS[facility.type]}
      </span>
      <h4>{facility.name}</h4>
      {school && <p className="muted small">{school.name}</p>}
      <dl className="popup-facts">
        <dt>Pojemność</dt>
        <dd>{facility.capacity !== null ? `${facility.capacity} os.` : '—'}</dd>
        <dt>Lokalizacja</dt>
        <dd>{facility.latitude !== null ? 'własna' : 'jak szkoła'}</dd>
      </dl>
      {facility.description && <p className="small">{facility.description}</p>}
      {school && (
        <Link className="btn-nav popup-action" to={`/mosir/schools/${school.id}`}>
          Panel szkoły
        </Link>
      )}
    </div>
  );
}

