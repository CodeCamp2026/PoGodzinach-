# Raport — MOBILE-1
Aktualizacja: 2026-12-10 17:50
Branch: feature/mobile | Ostatni commit: commit „Update reports” (poprzedni kod: d9ba382)

## Zrobione (działa na prawdziwym API)
BAZA GOTOWA: tak

- Nic nie jest jeszcze sprawdzone na prawdziwym API (backend niedostępny).

## Zrobione częściowo (na mocku / nieprzetestowane)
- Setup Expo SDK 58 + TypeScript + expo-router, wszystkie biblioteki natywne, pluginy w `app.json` (kamera, lokalizacja, MapLibre, NFC, własny plugin HCE, cleartext http). Dev build jeszcze nie uruchomiony.
- Przełącznik mocków `EXPO_PUBLIC_USE_MOCKS=true` → `src/api/client.ts` woła `mockRequest()` z `src/mocks/index.ts` (jedno miejsce, `// MOCK`). Nieznany endpoint → `ApiError("MOCK_MISSING", "Brak danych testowych dla <METHOD> <path>")`. Opóźnienie 300 ms (widać stany ładowania).
- Funkcje API dla całego kontraktu:
  - `src/api/auth.ts`: `login`, `register`, `getMe`, `logout`
  - `src/api/facilities.ts`: `getFacilities(filters)`, `getFacility(id)`, `getAvailability(facilityId, from, to)`
  - `src/api/reservations.ts`: `createReservation(data)`, `getMyReservations()`, `getReservation(id)`, `cancelReservation(id)`, `issueAccessToken(reservationId)`
  - `src/api/access.ts`: `verifyAccess({ credential, method, facilityId })`
- Logowanie, rejestracja (walidacja: e-mail, hasło min. 8 znaków, powtórzenie hasła, imię, nazwisko; przycisk zablokowany w trakcie wysyłania; błąd API pokazany przez `ErrorMessage`), konto + wyloguj, przekierowanie wg roli. Sprawdzone tylko typecheckiem.

## Niezrobione (i dlaczego)
- Krok 5 (dev build Androida) — wymaga człowieka i telefonu/emulatora.
- Krok 7 (łączenie branchy) i 8 (sprzątanie) — tylko na prośbę człowieka.

## Zmienione pliki
- `mobile/src/api/client.ts` (przełącznik mocków, typ `HttpMethod`), `mobile/src/api/auth.ts` (usunięty stary mock `EXPO_PUBLIC_MOCK_ROLE`), `mobile/src/api/facilities.ts`, `mobile/src/api/reservations.ts`, `mobile/src/api/access.ts`, `mobile/src/api/types.ts` (`direction` w `VerifyResponse` jest teraz wymagane)
- `mobile/src/mocks/index.ts`, `auth.ts`, oraz puste `facilities.ts`, `reservations.ts`, `access.ts`
- `mobile/app/index.tsx` (operator → `/(operator)`), `mobile/app/(operator)/_layout.tsx` (ekrany `index` i `scan`), `mobile/app/(user)/reservations/_layout.tsx` (nowy Stack zakładki), `mobile/app/(user)/facility/_layout.tsx` (komentarz)
- `mobile/.env.example`, `mobile/README.md`
- `.gitignore` (główny) — dodane `worktrees/`
- usunięte stare raporty (`mobile-1-setup-auth.md` i niezacommitowane `mobile-2/3/4-*`)

## Testy (komendy + wynik)
- `npx tsc --noEmit` (w `mobile/`) — 0 błędów, po każdym kroku.
- `npx expo-doctor` (poprzednia sesja) — 20/20.
- Nie uruchamiano: `expo start`, buildów, aplikacji na urządzeniu, prawdziwego backendu.

## Mocki (co jest w moim pliku mocków)
- `src/mocks/auth.ts`: `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/logout`. Dowolne hasło. Rola z e-maila: zawiera `operator` → SCHOOL_OPERATOR, `dyrektor` → SCHOOL_DIRECTOR, `admin` → MOSIR_ADMIN, reszta → USER. Token `mock:<email>` (żeby `/auth/me` działało po restarcie).

## Potrzebne od backendu / od innych agentów
- **Dla MOBILE-2/3/4 — jak dodać mock:** w swoim pliku dopisz do tablicy obiekt `{ method: 'GET', path: '/facilities/:id', handle: ({ params, query, body, token }) => ... }`. Błąd: `throw new ApiError(code, message, status)` z `@/api/client`. Typ `MockHandler` z `./index`.
- **Nawigacja (gotowa w bazie):**
  - MOBILE-2: zakładki `map`, `list`; `facility/[id]/index.tsx` jest w stosie `app/(user)/facility/_layout.tsx` — tytuł ustaw w ekranie (`<Stack.Screen options={{ title }} />`).
  - MOBILE-3: stos `app/(user)/reservations/_layout.tsx` już jest (tytuł `index` = „Moje rezerwacje”); `[id]/index`, `[id]/qr` — tytuły w ekranach. `facility/[id]/book.tsx` jest w stosie facility.
  - MOBILE-4: `app/(operator)/index.tsx` (tytuł „Kontrola wejścia”) i `scan.tsx` (tytuł „Skanowanie”) są zarejestrowane w layoucie; „Wyloguj” jest w nagłówku. Operator jest przekierowywany na `/(operator)` (z grupą — bo `/` to też `app/index.tsx`); wewnątrz używaj `router.push('/(operator)/scan')` albo `'/scan'`. `schoolId` operatora: `useAuth().user?.schoolId`.
- **Backend (brak w ARCHITECTURE.md — założenia w `types.ts`):** `POST /auth/register` (body `{email,password,firstName,lastName}`), odpowiedź login/register `{token, user}`, `GET /auth/me` `{id,email,firstName,lastName,role,schoolId}`, odpowiedź access-token `{credential, validFrom, validUntil}`, pole `direction` w `/access/verify`, `facilityName` w rezerwacji, odpowiedź `/availability` jako tablica `AvailabilitySlot`, odpowiedź `/cancel` jako `Reservation`, filtr `schoolId` w `GET /facilities`.

## Pytania do człowieka
- Dwa pierwsze commity (`6820881`, `ad14ac7`) mają stary format (prefiks `feat(mobile):` i stopkę `Co-Authored-By`), sprzeczny z nowymi zasadami. Poprawienie wymaga przepisania historii przed pierwszym pushem (tylko treść wiadomości) — czekam na decyzję. Branch nie jest jeszcze wypchnięty.
- Dev build: lokalnie `npx expo run:android` (Android Studio + JDK 17) czy EAS.

## Następny krok
- Worktree dla pozostałych agentów (w głównym folderze `PoGodzinach-`, działa lokalnie bez pushu):
  ```
  git worktree add worktrees/map -b feature/mobile-map feature/mobile
  git worktree add worktrees/reservations -b feature/mobile-reservations feature/mobile
  git worktree add worktrees/operator -b feature/mobile-operator-nfc feature/mobile
  ```
  W każdym potem: `cd worktrees/<nazwa>/mobile && npm install && cp .env.example .env` (ustawić `EXPO_PUBLIC_USE_MOCKS=true`).
- Push `feature/mobile` — po decyzji człowieka w sprawie dwóch starych commitów.
- Krok 5: dev build z człowiekiem.
