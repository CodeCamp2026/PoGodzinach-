import { lazy, Suspense, useRef, useState, type KeyboardEvent } from 'react';
import { geocodeAddress, reverseGeocode, type GeocodeResult } from '../../lib/geocode';
import type { Point } from './LocationMap';

const LocationMap = lazy(() => import('./LocationMap'));

// Adres placówki + jej punkt na mapie. Działa w obie strony: „Znajdź na mapie” ustawia pinezkę
// według adresu, a kliknięcie mapy lub przeciągnięcie pinezki wpisuje adres tego miejsca (Nominatim).
export function AddressLocationField({
  address,
  point,
  onAddressChange,
  onPointChange,
}: {
  address: string;
  point: Point | null;
  onAddressChange: (address: string) => void;
  onPointChange: (point: Point | null) => void;
}) {
  const [results, setResults] = useState<GeocodeResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Adres, dla którego ustalono obecny punkt — jeśli się zmieni, podpowiadamy ponowne wyszukanie.
  const [locatedFor, setLocatedFor] = useState(point ? address : '');
  // Numer ostatniego ustalania adresu z mapy — odpowiedź na starsze kliknięcie nie nadpisze nowszego.
  const reverseRequest = useRef(0);

  async function search() {
    const query = address.trim();
    if (query.length < 3) return setError('Wpisz adres: ulicę z numerem i miejscowość, np. ul. Narutowicza 4, Lublin.');
    reverseRequest.current++;
    setLocating(false);
    setSearching(true);
    setError(null);
    setNotice(null);
    setResults(null);
    try {
      const { results: found, streetOnly } = await geocodeAddress(query);
      if (streetOnly && found.length > 0) {
        setNotice(
          found.length > 1
            ? 'Nie znaleziono tego numeru budynku. Wybierz ulicę, a potem przeciągnij pinezkę na właściwy budynek.'
            : 'Nie znaleziono tego numeru budynku — pinezka wskazuje ulicę. Przeciągnij ją na właściwy budynek.',
        );
      }
      if (found.length === 0) {
        setError('Nie znaleziono tego adresu. Sprawdź zapis „ulica numer, miasto” albo kliknij właściwe miejsce na mapie.');
      } else if (found.length === 1) {
        choose(found[0]);
      } else {
        setResults(found);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nie udało się wyszukać adresu.');
    } finally {
      setSearching(false);
    }
  }

  function choose(result: GeocodeResult) {
    reverseRequest.current++;
    setLocating(false);
    onPointChange({ latitude: result.latitude, longitude: result.longitude });
    setLocatedFor(address);
    setResults(null);
  }

  /** Punkt wskazany na mapie lub przeciągniętą pinezką — uzupełniamy adres na podstawie współrzędnych. */
  async function handleMapChange(p: Point) {
    const request = ++reverseRequest.current;
    onPointChange(p);
    setLocatedFor(address);
    setResults(null);
    setError(null);
    setNotice(null);
    setLocating(true);
    try {
      const found = await reverseGeocode(p.latitude, p.longitude);
      if (request !== reverseRequest.current) return;
      if (found) {
        onAddressChange(found.label);
        setLocatedFor(found.label);
      } else {
        setNotice('Nie znaleziono adresu w tym miejscu — wpisz go ręcznie.');
      }
    } catch (e) {
      if (request !== reverseRequest.current) return;
      setNotice(e instanceof Error ? `Nie udało się ustalić adresu: ${e.message}` : 'Nie udało się ustalić adresu — wpisz go ręcznie.');
    } finally {
      if (request === reverseRequest.current) setLocating(false);
    }
  }

  /** Ręczna zmiana adresu unieważnia trwające ustalanie z mapy, żeby nie nadpisało wpisywanego tekstu. */
  function handleAddressChange(value: string) {
    reverseRequest.current++;
    setLocating(false);
    onAddressChange(value);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Enter w polu adresu wyszukuje, zamiast wysyłać cały formularz.
    if (e.key === 'Enter') {
      e.preventDefault();
      void search();
    }
  }

  const stale = point !== null && locatedFor !== '' && locatedFor !== address;

  return (
    <div className="span-2 address-field">
      <label>
        Adres *
        <span className="address-row">
          <input
            value={address}
            onChange={(e) => handleAddressChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="np. ul. Narutowicza 4, Lublin"
            required
          />
          <button type="button" className="btn-secondary" onClick={search} disabled={searching}>
            {searching ? 'Szukam…' : 'Znajdź na mapie'}
          </button>
        </span>
      </label>

      {results && (
        <div className="geocode-results" role="listbox" aria-label="Znalezione adresy">
          <span className="dash-label">Znaleziono kilka miejsc — wybierz właściwe:</span>
          {results.map((r, i) => (
            <button key={i} type="button" role="option" aria-selected={false} onClick={() => choose(r)}>
              {r.label}
            </button>
          ))}
        </div>
      )}
      {error && <p className="slot-editor-warn">{error}</p>}
      {notice && <p className="slot-editor-warn">{notice}</p>}
      {stale && !results && <p className="slot-editor-warn">Adres się zmienił — kliknij „Znajdź na mapie”, żeby zaktualizować punkt.</p>}

      <Suspense fallback={<div className="location-map location-map-loading">Ładowanie mapy…</div>}>
        <LocationMap value={point} onChange={(p) => void handleMapChange(p)} />
      </Suspense>

      {locating && <p className="muted small location-status">Ustalanie adresu z mapy…</p>}

      <p className="muted small location-status">
        {point ? (
          <>
            📍 {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)} · przeciągnij pinezkę albo kliknij mapę, żeby poprawić ·{' '}
            <button
              type="button"
              className="btn-link"
              onClick={() => {
                reverseRequest.current++;
                setLocating(false);
                onPointChange(null);
              }}
            >
              usuń lokalizację
            </button>
          </>
        ) : (
          'Brak lokalizacji — placówka nie pojawi się na mapie. Wyszukaj adres albo kliknij miejsce na mapie.'
        )}
      </p>
      <p className="muted small location-attribution">
        Wyszukiwanie i ustalanie adresów: ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>{' '}
        (Nominatim).
      </p>
    </div>
  );
}
