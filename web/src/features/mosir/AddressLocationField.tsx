import { lazy, Suspense, useState, type KeyboardEvent } from 'react';
import { geocodeAddress, type GeocodeResult } from '../../lib/geocode';
import type { Point } from './LocationMap';

const LocationMap = lazy(() => import('./LocationMap'));

// Adres placówki + jej punkt na mapie. Współrzędne wyszukujemy po adresie (Nominatim),
// a użytkownik może je poprawić, przeciągając pinezkę albo klikając w mapę.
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
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Adres, dla którego ustalono obecny punkt — jeśli się zmieni, podpowiadamy ponowne wyszukanie.
  const [locatedFor, setLocatedFor] = useState(point ? address : '');

  async function search() {
    const query = address.trim();
    if (query.length < 3) return setError('Wpisz adres: ulicę z numerem i miejscowość, np. ul. Narutowicza 4, Lublin.');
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
    onPointChange({ latitude: result.latitude, longitude: result.longitude });
    setLocatedFor(address);
    setResults(null);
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
            onChange={(e) => onAddressChange(e.target.value)}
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
        <LocationMap
          value={point}
          onChange={(p) => {
            onPointChange(p);
            setNotice(null);
            setLocatedFor(address);
            setResults(null);
          }}
        />
      </Suspense>

      <p className="muted small location-status">
        {point ? (
          <>
            📍 {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)} · przeciągnij pinezkę albo kliknij mapę, żeby poprawić ·{' '}
            <button type="button" className="btn-link" onClick={() => onPointChange(null)}>usuń lokalizację</button>
          </>
        ) : (
          'Brak lokalizacji — placówka nie pojawi się na mapie. Wyszukaj adres albo kliknij miejsce na mapie.'
        )}
      </p>
      <p className="muted small location-attribution">
        Wyszukiwanie adresów: ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>{' '}
        (Nominatim).
      </p>
    </div>
  );
}
