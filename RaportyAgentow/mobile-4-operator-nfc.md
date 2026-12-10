# Raport — MOBILE-4
Aktualizacja: 2026-12-10 16:08
Branch: feature/mobile-operator-nfc | Ostatni commit: 0cf6e27 (+ ten commit „Update report”)

## Zrobione (działa na prawdziwym API)
- Nic — backend niedostępny, aplikacja nie była uruchamiana na urządzeniu.

## Zrobione częściowo (na mocku / nieprzetestowane)
Wszystko poniżej jest sprawdzone wyłącznie przez `npx tsc --noEmit`. Nie było uruchomienia aplikacji, dev builda ani testu na telefonie.
- **Mock `POST /access/verify`** (`src/mocks/access.ts`): `demo-ok` → WEJŚCIE, potem WYJŚCIE, potem odmowa `TOKEN_ALREADY_USED`; `demo-expired` → `TOKEN_EXPIRED`; każdy inny kod → `ACCESS_DENIED`.
- **Wynik weryfikacji** (`src/features/operator/VerifyResult.tsx`): pełny ekran, zielony „WEJŚCIE” / niebieski „WYJŚCIE” / czerwony „ODMOWA”. Pod napisem: powód po polsku (`TOKEN_EXPIRED`, `TOKEN_REVOKED`, `TOKEN_ALREADY_USED`, `ACCESS_DENIED`; nieznany kod jest pokazywany jak jest), nazwa obiektu, „Rezerwacja do HH:MM”. Przycisk „Skanuj dalej”. Błąd żądania (np. brak sieci) → czerwony ekran z `message` z `ApiError`.
- **Wybór obiektu** (`app/(operator)/index.tsx`): `getFacilities({ schoolId })`, gdzie `schoolId` pochodzi z `useAuth().user`. Są stany ładowania, błędu z ponowieniem, braku obiektów i konta bez szkoły. Po wyborze: `router.push('/(operator)/scan', { facilityId, facilityName })`. „Wyloguj” jest w nagłówku (z layoutu MOBILE-1). **Na mockach lista pokaże błąd `MOCK_MISSING`**, dopóki nie zostanie połączony branch MOBILE-2 z mockiem `GET /facilities`.
- **Skaner QR** (`app/(operator)/scan.tsx`):
  - `CameraView` skanuje tylko kody `qr`; po odczycie skanowanie jest wstrzymane do „Skanuj dalej”.
  - Ten sam kod jest ignorowany przez 3 s, licząc też od zamknięcia wyniku.
  - Brak zgody na aparat → komunikat i przycisk „Zezwól na aparat” albo „Otwórz ustawienia”.
  - Przycisk „Zmień obiekt”.
- **Odczyt NFC u operatora** (`src/features/nfc/readCredential.ts`, przycisk „Odczytaj NFC” na `scan.tsx`, tylko Android):
  - Sprawdza, czy NFC jest obsługiwane i włączone (`ensureNfcReady.ts`), potem czyta tekst z pierwszego rekordu NDEF.
  - Dalej ten sam `verifyAccess` z `method: "NFC"` i ten sam ekran wyniku.
  - Można anulować; wyjście z ekranu przerywa oczekiwanie na tag.
- **Udostępnianie NFC u mieszkańca** (`app/(user)/reservations/[id]/nfc.tsx`, `src/features/nfc/shareCredential.ts`):
  - Przy wejściu na ekran woła `issueAccessToken(id)`, potem `react-native-hce` emuluje tag NDEF typu 4 z credentialem jako tekstem. Emulacja wyłącza się przy wyjściu z ekranu.
  - Ekran pokazuje „Przyłóż telefon do telefonu operatora”, godzinę ważności kodu i „Odczytano” po zdarzeniu `HCE_STATE_READ`.
  - Błąd (NFC wyłączone, brak obsługi, błąd API) → `ErrorMessage` z ponowieniem.
  - iOS → komunikat „NFC dostępne tylko na Androidzie — użyj kodu QR”.
  - Na mockach ekran pokaże `MOCK_MISSING`, dopóki MOBILE-3 nie doda mocka `POST /reservations/:id/access-token`.

## Niezrobione (i dlaczego)
- Test na urządzeniach (QR: dev build i telefon; NFC: dwa Androidy z NFC) — wymaga człowieka i sprzętu.
- Test na prawdziwym API — backend niedostępny (`.env` ma `EXPO_PUBLIC_USE_MOCKS=true` i adres-zaślepkę).
- Przycisk prowadzący do ekranu NFC — zgodnie z promptem dodaje go MOBILE-3 na ekranie QR (`router.push('/reservations/' + id + '/nfc')`).

## Zmienione pliki
- `mobile/src/mocks/access.ts`
- `mobile/src/features/operator/VerifyResult.tsx`
- `mobile/src/features/nfc/ensureNfcReady.ts`, `readCredential.ts`, `shareCredential.ts`
- `mobile/app/(operator)/index.tsx`, `mobile/app/(operator)/scan.tsx`
- `mobile/app/(user)/reservations/[id]/nfc.tsx`
- `RaportyAgentow/mobile-4-operator-nfc.md`
- Zmiany w cudzych plikach: brak.

## Testy (komendy + wynik)
- `npm install` (w `mobile/` worktree) — OK, kod wyjścia 0.
- `npx tsc --noEmit` (w `mobile/`) — 0 błędów, uruchamiane po każdym kroku przed commitem.
- Nie uruchamiano: `expo start`, buildów, aplikacji na urządzeniu, prawdziwego backendu, odczytu/emulacji NFC.

## Mocki (co jest w moim pliku mocków)
- `src/mocks/access.ts`: `POST /access/verify` — `demo-ok` (WEJŚCIE → WYJŚCIE → `TOKEN_ALREADY_USED`), `demo-expired` (`TOKEN_EXPIRED`), inny kod (`ACCESS_DENIED`). Stan jest trzymany w pamięci. Wszystko oznaczone `// MOCK`.
- Do testu skanera na mockach wystarczy kod QR z tekstem `demo-ok`, wygenerowany dowolnym generatorem.

## Potrzebne od backendu / od innych agentów
- **Backend:**
  - Pole `direction` (`ENTRY`/`EXIT`) w odpowiedzi `/access/verify` — nie ma go w ARCHITECTURE.md.
  - Kod powodu przy trzecim skanie: przyjąłem `TOKEN_ALREADY_USED`, którego nie ma w tabeli błędów (sekcja 10).
  - Filtr `schoolId` w `GET /facilities` musi działać dla operatora.
  - `/auth/me` musi zwracać `schoolId` dla `SCHOOL_OPERATOR`.
  - Odmowa przychodzi jako 200 z `granted: false` (wg ARCHITECTURE.md). Odpowiedź 4xx z `{code, message}` też jest obsłużona: czerwony ekran z `message`.
- **MOBILE-1:** w `types.ts` pole `direction` jest wymagane także przy odmowie — przy `granted: false` backend może go nie wysłać. Proponuję `direction?:`. Moja implementacja czyta `direction` tylko przy `granted: true`.
- **MOBILE-2:** mock `GET /facilities` z obsługą `schoolId` (mock operatora ma `schoolId` `00000000-0000-0000-0000-0000000000aa`), żeby lista operatora działała na mockach.
- **MOBILE-3:** mock `POST /reservations/:id/access-token` oraz przycisk „Wejście przez NFC” na ekranie QR (tylko Android) → `/reservations/{id}/nfc`. Uwaga: wejście na ekran NFC wydaje nowy token, więc stary QR przestaje działać.

## Pytania do człowieka
- Kiedy będzie dev build i dwa Androidy z NFC do testu? Bez tego QR i NFC zostają „zrobione częściowo”.
- `react-native-hce` emuluje tag z AID `D2760000850101` (plugin MOBILE-1). Odczyt przez `NfcTech.Ndef` po stronie operatora powinien go rozpoznać jako tag typu 4, ale trzeba to sprawdzić na sprzęcie.

## Następny krok
- Połączyć branch z `feature/mobile`, zbudować dev build i przetestować:
  1. QR z `demo-ok` (WEJŚCIE → WYJŚCIE → ODMOWA);
  2. NFC na dwóch Androidach;
  3. prawdziwy backend z `EXPO_PUBLIC_USE_MOCKS=false`.

MOBILE-4 gotowy do połączenia.
