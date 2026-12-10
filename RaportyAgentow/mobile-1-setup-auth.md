# Raport — MOBILE-1 (Setup, nawigacja, logowanie)
Aktualizacja: 2026-12-10 16:30
Ostatni commit: `feat(mobile): klient API, typy, sesja, nawigacja i UI (M-002)` (poprzedni: `6820881` M-001)

Branch `feat/mobile` utworzony przeze mnie z `main` (nie istniał). Wszyscy agenci mobilni pracują na nim.

## Zrobione (działa na prawdziwym API, sprawdzone)
- brak — backendu jeszcze nie ma, więc nic nie zostało sprawdzone na prawdziwym API.

## Zrobione częściowo (np. na mocku)
- [M-001] Projekt Expo SDK 58 + TypeScript + expo-router w `mobile/`. Zainstalowane wszystkie zależności natywne od razu: expo-router, expo-secure-store, expo-dev-client, expo-camera, expo-location, @maplibre/maplibre-react-native, react-native-qrcode-svg, react-native-svg, react-native-nfc-manager, react-native-hce (+ expo-font, @expo/vector-icons, safe-area-context, screens, linking, constants). Pluginy w `app.json`: kamera, lokalizacja, MapLibre, NFC (`android.permission.NFC`), lokalny plugin HCE (`plugins/withHce.js`: usługa `CardService` + `res/xml/aid_list.xml` z AID `D2760000850101`, `uses-feature nfc.hce required=false`), lokalny plugin `withCleartextTraffic` (http do backendu po IP). Sprawdzone: `npx expo config --type introspect` pokazuje usługę HCE, aid_list, uprawnienia NFC/CAMERA/LOCATION, cleartext; `npx expo-doctor` 20/20. **Dev build nie był uruchamiany** (zgodnie z zasadami) — „częściowo”, bo nie wiadomo jeszcze, czy kompiluje się natywnie.
- [M-002] Klient API (`api<T>()`: baza `EXPO_PUBLIC_API_URL + /api/v1`, Bearer, `ApiError(code,message,status)`, `NETWORK_ERROR` „Brak połączenia z serwerem.”, 204, przy 401 na żądaniu z tokenem → wylogowanie), typy całego kontraktu, kontekst sesji (token w expo-secure-store, `GET /auth/me` na starcie), ekrany logowania/rejestracji z walidacją pól, konto + wyloguj, przekierowanie wg roli. Działa tylko typecheck — nieprzetestowane w uruchomionej aplikacji ani na backendzie. Logowanie/rejestracja mają tymczasowy mock (`EXPO_PUBLIC_MOCK_ROLE`).
- Nawigacja: `app/_layout.tsx` z `Stack.Protected` — grupa `(auth)` tylko bez sesji, `(user)` tylko dla `USER`, `(operator)` tylko dla `SCHOOL_OPERATOR` (operator nie wejdzie w ekrany `(user)`). `app/index.tsx`: brak sesji → `/login`, USER → `/map`, SCHOOL_OPERATOR → `/scanner`, SCHOOL_DIRECTOR/MOSIR_ADMIN → „Ta rola korzysta z panelu web” + Wyloguj, błąd startu → komunikat + „Spróbuj ponownie”.
- Wspólne UI w `src/components/ui/` (import z `@/components/ui`): `Button` (primary/secondary/danger, loading), `Screen` (safe area, `scroll`), `Loading`, `ErrorMessage` (+ helper `errorMessage(e)`), `EmptyState`, `TextField` (label + error), motyw `theme.ts` (`colors`, `spacing`, `radius`, `fontSize`).

## Niezrobione
- [M-000] Uruchomienie dev builda — czeka na człowieka (komendy niżej).
- [M-012] Sprzątanie przed demo — dopiero na prośbę człowieka.

## Zmienione pliki
- `mobile/package.json`, `mobile/package-lock.json`, `mobile/app.json`, `mobile/eas.json`, `mobile/tsconfig.json` (alias `@/*` → `src/*`), `mobile/.npmrc` (`legacy-peer-deps=true` — bez tego npm odrzuca instalację przez konflikt peer react-dom/react w SDK 58), `mobile/.gitignore`, `mobile/.env.example`, `mobile/README.md`, `mobile/assets/*`
- `mobile/plugins/withHce.js`, `mobile/plugins/withCleartextTraffic.js`
- `mobile/src/api/client.ts`, `mobile/src/api/types.ts`, `mobile/src/api/auth.ts`
- `mobile/src/auth/AuthProvider.tsx`, `mobile/src/auth/validation.ts`
- `mobile/src/components/ui/{Button,Screen,Loading,ErrorMessage,EmptyState,TextField,theme,index}.ts(x)`
- `mobile/src/mocks/auth.ts`
- `mobile/app/_layout.tsx`, `mobile/app/index.tsx`, `mobile/app/(auth)/{_layout,login,register}.tsx`, `mobile/app/(user)/_layout.tsx`, `mobile/app/(user)/account.tsx`, `mobile/app/(user)/facility/_layout.tsx`, `mobile/app/(operator)/_layout.tsx`
- usunięte `mobile/src/api/.gitkeep`, `mobile/src/components/.gitkeep`

## Testy i komendy (dokładnie co uruchomiono i z jakim wynikiem)
- `npx tsc --noEmit` (w `mobile/`) — 0 błędów.
- `npx expo-doctor` — 20/20 checks passed (po doinstalowaniu `expo-font`).
- `npx expo config --type introspect` — konfiguracja natywna zawiera HCE service, aid_list, NFC/CAMERA/LOCATION, `usesCleartextTraffic`.
- NIE uruchamiano: `npx expo start`, `expo run:android`, EAS build, testów na urządzeniu, żadnych wywołań backendu.

## Mocki w kodzie (lista plików albo „brak”)
- `mobile/src/mocks/auth.ts` + linie `// MOCK` w `mobile/src/api/auth.ts`. Aktywne tylko gdy `.env` ma `EXPO_PUBLIC_MOCK_ROLE=USER` lub `SCHOOL_OPERATOR` — wtedy login/rejestracja dowolnymi danymi i `/auth/me` zwracają użytkownika testowego z tokenem `mock-token` (zapytania innych endpointów idą z tym tokenem — na prawdziwym backendzie dostaną 401 i wylogują). Przy pustej zmiennej wszystko idzie do prawdziwego API.

## Zmiany w cudzych plikach (albo „brak”)
- brak. Dodałem `app/(user)/facility/_layout.tsx` (prosty `Stack`) — nie było go na żadnej liście, a jest potrzebny nawigacji, żeby `facility/[id]/index` i `facility/[id]/book` były jednym ukrytym stosem pod zakładkami.

## Potrzebne od backendu / od innych agentów
- **Backend / ARCHITECTURE.md:**
  - `POST /auth/register` nie istnieje w ARCHITECTURE.md (jest tylko login/logout/activate-director/me). Założenie w kodzie: body `{email, password, firstName, lastName}`.
  - Kształt odpowiedzi `POST /auth/login` (i register) nieopisany. Założenie: `{ token: string, user: User }`.
  - `GET /auth/me` — założenie: `{ id, email, firstName, lastName, role, schoolId }` (`schoolId` potrzebne operatorowi).
  - Odpowiedź `POST /reservations/{id}/access-token` — założenie `{ credential, validFrom, validUntil }`.
  - `POST /access/verify` — brak pola `direction: "ENTRY"|"EXIT"` w ARCHITECTURE.md (w typie jest opcjonalne).
  - `Reservation` — założenie, że odpowiedź zawiera `facilityName` (opcjonalne w typie).
  - Statusy rezerwacji: ARCHITECTURE.md ma też `EXPIRED` i typ `COMPANY` — są w typach, mobilka tworzy tylko INDIVIDUAL/GROUP.
- **MOBILE-2:** ekrany `app/(user)/map.tsx`, `list.tsx`, `facility/[id]/index.tsx` — nazwy zakładek `map` i `list` są już w `_layout`. Stos `facility/_layout.tsx` już istnieje; tytuł ustaw przez `<Stack.Screen options={{ title }} />` w ekranie. Typy `Facility`, `FacilityType`, `FacilityFilters`, `AvailabilitySlot` w `@/api/types`.
- **MOBILE-3:** zakładka nazywa się `reservations` i ma `headerShown: false` — **utwórz `app/(user)/reservations/_layout.tsx` (Stack)** z własnymi tytułami, inaczej zakładka nie będzie pasować do tras. Typy `Reservation`, `CreateReservationRequest`, `AccessTokenResponse` w `@/api/types`.
- **MOBILE-4:** ekran startowy operatora musi się nazywać **`app/(operator)/scanner.tsx`** (na niego przekierowuje `app/index.tsx`, a `_layout` nadaje mu tytuł „Kontrola wejścia”). **Nie twórz `app/(operator)/index.tsx`** — koliduje z `app/index.tsx` (oba to „/”). Wybór obiektu może być w `scanner.tsx` albo osobnym ekranie (np. `scan.tsx`). Przycisk „Wyloguj” jest w nagłówku layoutu. Typy `VerifyRequest`, `VerifyResponse`, `AccessMethod` w `@/api/types`; `schoolId` operatora: `useAuth().user?.schoolId`.
- Wszyscy: `api<T>(path, { method, body, query })` z `@/api/client` (`query` pomija `undefined`/`null`), błędy łap jako `ApiError` i pokazuj `message` (albo `errorMessage(e)` z `@/components/ui`).

## Otwarte decyzje dla człowieka
- Dev build: lokalnie (`npx expo run:android`, wymaga Android Studio + JDK 17) czy EAS (`npx eas-cli@latest build --profile development --platform android`, wymaga konta Expo; przy pierwszym buildzie EAS poprosi o utworzenie projektu i doda `extra.eas.projectId` do `app.json`).
- `.npmrc` z `legacy-peer-deps=true` — świadome obejście konfliktu peer w SDK 58.

## Następny krok
- Człowiek: `cd mobile && npm install && cp .env.example .env` (ustawić IP), potem dev build: `npx expo run:android` (telefon USB) **albo** `npx eas-cli@latest build --profile development --platform android`; następnie `npx expo start --dev-client`.
- MOBILE-1: po uruchomieniu backendu sprawdzić logowanie/rejestrację/`/auth/me` na prawdziwym API i dopasować typy; na prośbę — M-012.
