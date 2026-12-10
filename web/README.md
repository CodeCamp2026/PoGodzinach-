# Panel web

TypeScript, dla MOSiR (`features/mosir`) i szkół (`features/school`).
`features/operator` to osobny ekran skanera QR/NFC, bez dostępu do panelu (W-009 — inna osoba).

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
| `operator@demo.pl` | Operator wejścia |
| `anna@demo.pl` | Mieszkaniec — można go dodać jako operatora |

Prawdziwe API: uruchom z `VITE_USE_MOCKS=false`. Żądania `/api/...` serwer deweloperski przekazuje
wtedy do backendu pod `http://localhost:8080` (inny adres: `VITE_API_PROXY_TARGET`).

## Ekrany

| Trasa | Rola | Zadania |
|---|---|---|
| `/login` | wszyscy | W-002 — logowanie, przekierowanie według roli |
| `/activate` | dyrektor z tokenem | aktywacja konta dyrektora |
| `/mosir` | MOSIR_ADMIN | W-003 placówki + token dyrektora, W-004 obiekty |
| `/school` | SCHOOL_DIRECTOR | W-005 kalendarz, W-006 rezerwacje, W-007 operatorzy, W-008 serie firmowe |
| `/operator` | operator, dyrektor, MOSiR | W-009 — zaślepka, robi inna osoba |

Mieszkaniec (USER) nie ma panelu web — dostaje komunikat, że ma używać aplikacji mobilnej.

## Kalendarz i plan lekcji

- Widok tygodnia 06:00–22:00 na pełnej wysokości — przewija się tylko strona, nagłówek z dniami zostaje u góry.
  Przeciągnij myszą po kolumnie dnia, wybierz „Dostępny” / „Niedostępny” (z notatką) / „Wyczyść”, potem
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
