# Panel web

TypeScript, dla MOSiR (`features/mosir`) i szkół (`features/school`).
Ekran skanera QR/NFC dla operatora wejścia nie jest częścią panelu web (usunięty, patrz W-009 w TASKS).

Framework: React + Vite + React Router (W-001).

## Uruchomienie

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm test           # testy jednostkowe (vitest)
npm run build      # typecheck + build produkcyjny do dist/
```

### Dane testowe (mock) a prawdziwe API

Domyślnie panel działa na atrapie API w pamięci przeglądarki (`src/api/mock.ts`) — nie trzeba backendu.
Dane wracają do stanu początkowego po odświeżeniu strony.

Konta testowe (hasło `demo1234`, są też przyciski na ekranie logowania):

| Email | Rola |
|---|---|
| `mosir@demo.pl` | MOSiR |
| `dyrektor@demo.pl` | Dyrektor (Szkoła Podstawowa nr 10) |
| `operator@demo.pl` | Operator wejścia — nie ma panelu web, logowanie kończy się komunikatem |
| `anna@demo.pl` | Mieszkaniec — można go dodać jako operatora |

Prawdziwe API: uruchom z `VITE_USE_MOCKS=false`. Żądania `/api/...` serwer deweloperski przekazuje
wtedy do backendu pod `http://localhost:8080` (inny adres: `VITE_API_PROXY_TARGET`).

## Ekrany

| Trasa | Rola | Zadania |
|---|---|---|
| `/login` | wszyscy | W-002 — logowanie, przekierowanie według roli |
| `/activate` | dyrektor z tokenem | aktywacja konta dyrektora |
| `/mosir` | MOSIR_ADMIN | pulpit (N-001), W-003 placówki + token dyrektora, W-004 obiekty, W-011 mapa |
| `/school` | SCHOOL_DIRECTOR | pulpit (N-001), W-005 kalendarz, W-006 rezerwacje, W-007 operatorzy, W-008 serie firmowe |

Mieszkaniec (USER) i operator wejścia (SCHOOL_OPERATOR) nie mają panelu web — dostają komunikat przy logowaniu.

## Lokalizacja placówki

W formularzu placówki nie wpisuje się współrzędnych. „Znajdź na mapie” (albo Enter w polu adresu) wyszukuje adres
w Nominatim (OpenStreetMap, `src/lib/geocode.ts`) — przy kilku wynikach trzeba wybrać właściwy. Pinezkę można
przeciągnąć albo kliknąć w mapę, żeby poprawić punkt. Format adresu: „ulica numer, miasto” (np. `ul. Narutowicza 4, Lublin`);
skróty „ul.”/„al.”/„os.” są usuwane z zapytania (Nominatim ich nie rozumie), wyniki z innych miast są odrzucane, a gdy
OpenStreetMap nie zna numeru budynku, pinezka trafia na samą ulicę. Zapytanie idzie tylko po kliknięciu (zasady Nominatim:
maks. 1/s), więc wymaga internetu także w trybie mocków.

## Kalendarz i plan lekcji

- Widok tygodnia 06:00–22:00 na pełnej wysokości — przewija się tylko strona, nagłówek z dniami zostaje u góry.
  Kliknięcie w blok albo przeciągnięcie po kolumnie dnia od razu otwiera okienko edycji: godziny od–do, status
  (kolor: zielony „Dostępny” / czerwony „Niedostępny” z notatką), kopiowanie na inne dni tygodnia, „Wyczyść”.
  Kalendarz pokazuje zmianę na żywo; konflikt z potwierdzoną rezerwacją blokuje „Zastosuj”. Na koniec
  „Zapisz zmiany”. Nieustawione godziny są zamknięte.
- Każdy blok (ciągły przedział o tym samym statusie i notatce) ma uchwyt ⠿ i godziny. Złap za uchwyt i przeciągnij
  wyżej lub niżej, żeby przesunąć blok w tym samym dniu. Nie da się przesunąć dostępnego bloku z rezerwacją w środku
  ani przykryć rezerwacji blokadą.
- **Plan lekcji** (przycisk nad kalendarzem), trzy kroki:
  1. Tygodniowy plan: wpisz lekcje ręcznie (dzień, od, do, opis) albo dopisz z pliku CSV `dzień;od;do;opis`,
     np. `pon;08:00;08:45;WF 1a` (szablon do pobrania). Wersja robocza zapisuje się w przeglądarce
     (`localStorage`) osobno dla każdego obiektu — można ją potem nałożyć na kolejny semestr.
  2. Okres: przyciski „I semestr”, „II semestr”, „Cały rok szkolny” (od 1.09 do ostatniego piątku czerwca;
     II semestr roboczo od 1.02 — `src/lib/schoolYear.ts`) albo własne daty. Zawsze od dziś — przeszłe dni bez zmian.
  3. Podgląd i zatwierdzenie: lekcje (zaokrąglone do siatki 30 min) stają się `UNAVAILABLE`. Potwierdzonych
     rezerwacji plan nie rusza — pokazuje je jako kolizje. Zostają zwykłe przedziały dostępności (bez nowego
     endpointu); zapis idzie po 6 dni równolegle.
- Uwaga: import planu jest poza zakresem MVP według PRD/AGENTS (N-002–N-004) — dodany na prośbę, do akceptacji zespołu.

## Struktura

- `src/api/endpoints.ts` — wszystkie wywołania API; założenia co do kontraktu oznaczone `ZAŁOŻENIE`.
- `src/api/client.ts` — klient HTTP (`/api/v1`, token Bearer, błędy `{ code, message }`).
- `src/api/mock.ts` — atrapa backendu na czas pracy bez API.
- `src/auth/AuthContext.tsx` — sesja, role, ochrona tras.
- `src/lib/time.ts` — siatka 30 min, minimum 60 min, strefa Europe/Warsaw (testy: `time.test.ts`).
- `src/config.ts` — przełącznik mocków i zakres godzin kalendarza (14:00–22:00, T-003).

## Założenia do uzgodnienia z backendem (Osoba 1)

1. `POST /auth/login` zwraca `{ accessToken }`, wysyłany potem jako `Authorization: Bearer` (T-002).
2. `GET /auth/me` zwraca `schoolId` dyrektora/operatora.
3. `POST /admin/schools/{id}/activation-token` zwraca `{ activationToken, expiresAt }`.
4. `GET /facilities/{id}/availability?from=&to=` zwraca `{ slots: [...] }`.
5. `PUT .../availability` przyjmuje `{ from, to, slots }` i zastępuje przedziały w tym zakresie
   (w ARCHITECTURE.md jest samo `{ slots }` — bez zakresu nie da się wyczyścić dnia).
6. **Brak w ARCHITECTURE.md:** `GET /schools/{id}/reservations?facilityId=&from=&to=` — lista rezerwacji placówki.
7. `POST /schools/{id}/members` przyjmuje `{ email }` istniejącego konta.
8. Kolizja serii firmowej: `409 { code: "RESERVATION_CONFLICT", message, conflicts: ["YYYY-MM-DD", ...] }`.
9. **Brak w ARCHITECTURE.md:** `GET /admin/stats` i `GET /schools/{id}/stats?from=&to=&bucket=day|month` — pulpit (sposób liczenia: `src/lib/usageStats.ts`).
