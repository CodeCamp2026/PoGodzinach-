import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cityOf,
  formatAddress,
  formatPlaceLabel,
  geocodeAddress,
  inCity,
  parseNominatim,
  reverseGeocode,
  roundCoordinate,
  toSearchQuery,
  withoutHouseNumber,
} from './geocode';

afterEach(() => vi.unstubAllGlobals());

const NARUTOWICZA = {
  display_name: '4, Prezydenta Gabriela Narutowicza, Czwartek, Śródmieście, Lublin, województwo lubelskie, 20-004, Polska',
  lat: '51.24598765432',
  lon: '22.5612345678',
  address: { house_number: '4', road: 'Prezydenta Gabriela Narutowicza', city: 'Lublin', postcode: '20-004' },
};

describe('formatPlaceLabel', () => {
  it('zapisuje adres po polsku: ulica numer, kod miasto', () => {
    expect(formatPlaceLabel(NARUTOWICZA)).toBe('Prezydenta Gabriela Narutowicza 4, 20-004 Lublin');
  });

  it('dodaje nazwę obiektu na początku', () => {
    expect(formatPlaceLabel({ ...NARUTOWICZA, name: 'Wojewódzka Biblioteka Publiczna' })).toBe(
      'Wojewódzka Biblioteka Publiczna, Prezydenta Gabriela Narutowicza 4, 20-004 Lublin',
    );
  });

  it('obsługuje miejscowość bez ulic (wieś)', () => {
    expect(formatPlaceLabel({ display_name: 'x', lat: '0', lon: '0', address: { village: 'Jakubowice', house_number: '12' } })).toBe(
      '12, Jakubowice',
    );
  });

  it('bez szczegółów adresu zwraca pełną nazwę z Nominatim', () => {
    expect(formatPlaceLabel({ display_name: 'Lublin, Polska', lat: '0', lon: '0' })).toBe('Lublin, Polska');
  });
});

describe('formatAddress', () => {
  it('pomija nazwę obiektu — do uzupełnienia pola adresu z mapy', () => {
    expect(formatAddress({ ...NARUTOWICZA, name: 'Wojewódzka Biblioteka Publiczna' })).toBe(
      'Prezydenta Gabriela Narutowicza 4, 20-004 Lublin',
    );
  });
});

describe('przygotowanie zapytania', () => {
  it('usuwa skróty typu ulicy, których Nominatim nie rozpoznaje', () => {
    expect(toSearchQuery('ul. Narutowicza 4, Lublin')).toBe('Narutowicza 4, Lublin');
    expect(toSearchQuery('al. Racławickie 14, 20-037 Lublin')).toBe('Racławickie 14, 20-037 Lublin');
    expect(toSearchQuery('Lublin, ul. Szkolna 3')).toBe('Lublin, Szkolna 3');
    expect(toSearchQuery('Ulica Polna 1, Kraków')).toBe('Polna 1, Kraków');
  });

  it('nie rusza nazw zaczynających się podobnie', () => {
    expect(toSearchQuery('Ułańska 5, Lublin')).toBe('Ułańska 5, Lublin');
    expect(toSearchQuery('Plac Litewski 1, Lublin')).toBe('Plac Litewski 1, Lublin');
  });

  it('withoutHouseNumber zostawia samą ulicę i miasto', () => {
    expect(withoutHouseNumber('Szkolna 3, Lublin')).toBe('Szkolna, Lublin');
    expect(withoutHouseNumber('Narutowicza 4/6, 20-004 Lublin')).toBe('Narutowicza, 20-004 Lublin');
    expect(withoutHouseNumber('Zielona 24a, Lublin')).toBe('Zielona, Lublin');
  });

  it('cityOf bierze ostatnią część adresu bez kodu pocztowego', () => {
    expect(cityOf('ul. Narutowicza 4, 20-004 Lublin')).toBe('lublin');
    expect(cityOf('ul. Narutowicza 4')).toBeNull();
  });

  it('inCity odrzuca trafienia z innych miast', () => {
    const krasnik = { label: 'Szkolna 3, Kraśnik', latitude: 50.9, longitude: 22.2, city: 'Kraśnik' };
    const lublin = { label: 'Szkolna 3, Lublin', latitude: 51.2, longitude: 22.5, city: 'Lublin' };
    expect(inCity([krasnik, lublin], 'lublin')).toEqual([lublin]);
    expect(inCity([krasnik], null)).toEqual([krasnik]);
  });
});

describe('parseNominatim', () => {
  it('zamienia odpowiedź Nominatim na współrzędne liczbowe, zaokrąglone do 6 miejsc', () => {
    expect(parseNominatim([NARUTOWICZA])).toEqual([
      { label: 'Prezydenta Gabriela Narutowicza 4, 20-004 Lublin', latitude: 51.245988, longitude: 22.561235, city: 'Lublin' },
    ]);
  });

  it('pomija powtórzone opisy (kilka odcinków tej samej ulicy)', () => {
    const street = { display_name: 'Szkolna', lat: '51', lon: '22' };
    expect(parseNominatim([street, { ...street, lat: '51.1' }])).toHaveLength(1);
  });

  it('pomija wyniki z nieprawidłowymi współrzędnymi', () => {
    expect(parseNominatim([{ display_name: 'x', lat: 'abc', lon: '22' }])).toEqual([]);
  });

  it('roundCoordinate', () => {
    expect(roundCoordinate(22.12345678)).toBe(22.123457);
  });
});

describe('geocodeAddress', () => {
  it('pyta Nominatim o adres w Polsce (bez „ul.”) i zwraca wyniki', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [{ display_name: 'A', lat: '51', lon: '22' }] });
    vi.stubGlobal('fetch', fetchMock);
    await expect(geocodeAddress('ul. Narutowicza 4, Lublin')).resolves.toEqual({
      results: [{ label: 'A', latitude: 51, longitude: 22 }],
      streetOnly: false,
    });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.hostname).toBe('nominatim.openstreetmap.org');
    expect(url.searchParams.get('q')).toBe('Narutowicza 4, Lublin');
    expect(url.searchParams.get('countrycodes')).toBe('pl');
    expect(url.searchParams.get('addressdetails')).toBe('1');
  });

  it('gdy numeru nie ma w wpisanym mieście (jest w innym), szuka samej ulicy w tym mieście', async () => {
    const place = (city: string) => ({ display_name: city, lat: '51', lon: '22', address: { road: 'Szkolna', city } });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => [place('Kraśnik')] })
      .mockResolvedValueOnce({ ok: true, json: async () => [place('Lublin')] });
    vi.stubGlobal('fetch', fetchMock);
    await expect(geocodeAddress('ul. Szkolna 3, Lublin')).resolves.toEqual({
      results: [{ label: 'Szkolna, Lublin', latitude: 51, longitude: 22, city: 'Lublin' }],
      streetOnly: true,
    });
    expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get('q')).toBe('Szkolna, Lublin');
  }, 5000);

  it('zgłasza błąd, gdy usługa nie odpowiada', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }));
    await expect(geocodeAddress('x')).rejects.toThrow('429');
  }, 5000);
});

describe('reverseGeocode', () => {
  it('zamienia punkt na mapie na adres (bez nazwy obiektu)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ...NARUTOWICZA,
        name: 'Szkoła Podstawowa nr 1',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(reverseGeocode(51.24598765432, 22.5612345678)).resolves.toEqual({
      label: 'Prezydenta Gabriela Narutowicza 4, 20-004 Lublin',
      latitude: 51.245988,
      longitude: 22.561235,
      city: 'Lublin',
    });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/reverse');
    expect(url.searchParams.get('lat')).toBe('51.24598765432');
    expect(url.searchParams.get('lon')).toBe('22.5612345678');
    expect(url.searchParams.get('zoom')).toBe('18');
    expect(url.searchParams.get('addressdetails')).toBe('1');
  }, 5000);

  it('zwraca null, gdy w tym miejscu nie ma adresu', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ error: 'Unable to geocode' }) }));
    await expect(reverseGeocode(0, 0)).resolves.toBeNull();
  }, 5000);
});
