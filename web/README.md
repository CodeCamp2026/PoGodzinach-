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

### Backend i dane demo

Panel zawsze korzysta z prawdziwego API. Żądania `/api/...` serwer deweloperski przekazuje do backendu
pod `http://localhost:8080` (inny adres: `VITE_API_PROXY_TARGET`). Najprościej uruchomić bazę i backend
z katalogu głównego:

```bash
docker compose up -d postgres backend
```

Migracja `V14__seed_demo_data.sql` zakłada konta demo i przykładowe dane (szkoły, obiekty, dostępność,
rezerwacje, serie firmowe). Hasło wszystkich kont: `demo1234`.

| Email | Rola |
|---|---|
| `mosir@demo.pl` | MOSiR |
| `dyrektor@demo.pl` | Dyrektor (Szkoła Podstawowa nr 1) |
| `dyrektor2@demo.pl` | Dyrektor (Liceum Ogólnokształcące nr 2) |
| `operator@demo.pl` | Operator wejścia — nie ma panelu web, logowanie kończy się komunikatem |
| `mieszkaniec@demo.pl`, `mieszkaniec2@demo.pl` | Mieszkańcy — można ich dodać jako operatorów |

Dane demo są liczone względem `current_date` w chwili wykonania migracji.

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
maks. 1/s), więc wymaga internetu.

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

- `src/api/endpoints.ts` — wszystkie wywołania API; miejsca wymagające mapowania kontraktu opisane komentarzem.
- `src/api/client.ts` — klient HTTP (`/api/v1`, token Bearer, błędy `{ code, message }`).
- `src/auth/AuthContext.tsx` — sesja, role, ochrona tras.
- `src/lib/time.ts` — siatka 30 min, minimum 60 min, strefa Europe/Warsaw (testy: `time.test.ts`).
- `src/config.ts` — zakres godzin kalendarza (14:00–22:00, T-003).

## Kontrakt backendu

1. `POST /auth/login` zwraca `{ token, user }`; panel wysyła `token` jako `Authorization: Bearer` (T-002).
2. `GET /auth/me` zwraca `schoolId` dyrektora/operatora.
3. `POST /admin/schools/{id}/activation-token` zwraca `{ activationToken, expiresAt }`.
4. `GET /facilities/{id}/availability?from=&to=` zwraca `{ slots: [...] }`.
5. `PUT .../availability` przyjmuje `{ from, to, slots }` i zastępuje przedziały w tym zakresie
   (w ARCHITECTURE.md jest samo `{ slots }` — bez zakresu nie da się wyczyścić dnia).
6. **Brak w ARCHITECTURE.md:** `GET /schools/{id}/reservations?facilityId=&from=&to=` — lista rezerwacji placówki.
7. `POST /schools/{id}/members` przyjmuje `{ email }` istniejącego konta.
8. Kolizja serii firmowej: `409 { code: "SERIES_CONFLICTS", message, conflicts: [{ startsAt, endsAt, reason }] }`.
9. **Brak w ARCHITECTURE.md:** `GET /admin/stats` i `GET /schools/{id}/stats?from=&to=&bucket=day|month` — pulpit (sposób liczenia: `src/lib/usageStats.ts`).

## Wygląd

Motyw jest wspólny z aplikacją mobilną (`mobile/src/components/ui/theme.ts`, `mobile/design/README.md`):
zielony MOSiR `#8dc63f` z ciemnym tekstem, zielony tekst `#4a7a1a`, szary `#636466`, czerwień `#ed1c24`
tylko w akcentach. Zmienne są w `:root` w `src/index.css`. Ikony typów obiektów pochodzą z `mobile/design/icons`.
Logo MOSiR Lublin (`src/assets/mosir-lublin*.svg`) i favicon pobrano z mosir.lublin.pl —
przed publicznym wdrożeniem trzeba potwierdzić z MOSiR zgodę na użycie znaku.
