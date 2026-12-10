# Raport — MOBILE-3
Aktualizacja: 2026-12-10 16:10
Branch: feature/mobile-reservations | Ostatni commit: 0de616b (+ ten commit „Update report”)

## Zrobione (działa na prawdziwym API)
- Nic — backend nie jest dostępny (na `origin` brak działającego backendu), wszystko sprawdzone tylko na mockach / typecheckiem.

## Zrobione częściowo (na mocku / nieprzetestowane)
- **Logika slotów** `src/features/reservations/slots.ts`: `buildDaySlots(availability, reservations, day, now?)` — sloty 30 min, stany `free`/`unavailable`/`taken` (brak AVAILABLE = zamknięte, UNAVAILABLE wygrywa, slot w przeszłości = niedostępny, zamknięte godziny na brzegach dnia obcięte). `isValidSelection` — tylko kolejne wolne sloty, min. 2. Sprawdzone skryptem node (wynik niżej).
- **Kalendarz i formularz** `app/(user)/facility/[id]/book.tsx`: pasek dni (dziś + 13), siatka slotów w 3 kolorach + legenda, wybór tap początku / tap końca (drugi tap przyjmowany tylko, gdy daje poprawny przedział), podsumowanie „16:00–17:30 · 1 h 30 min · 0,00 zł”, przełącznik Indywidualna/Grupowa, liczba uczestników (min. 2), „Zarezerwuj” nieaktywny do poprawnego wyboru. Cena nie jest wysyłana. `SLOT_UNAVAILABLE` / `RESERVATION_CONFLICT` → `message`, czyszczenie wyboru, odświeżenie. Sukces → `router.replace('/reservations/' + id)`.
- **Moje rezerwacje** `app/(user)/reservations/index.tsx`: sekcje „Nadchodzące” / „Zakończone i anulowane”, obiekt, data, godziny, typ, status; pusty stan; pull-to-refresh; odświeżanie przy wejściu na zakładkę.
- **Szczegóły** `app/(user)/reservations/[id]/index.tsx`: dane rezerwacji, cena z backendu, „Pokaż kod wejścia” (tylko CONFIRMED i niezakończona), „Anuluj rezerwację” tylko przed startem, z potwierdzeniem na ekranie (bez systemowego alertu).
- **Kod QR** `app/(user)/reservations/[id]/qr.tsx`: przy każdym wejściu na ekran `issueAccessToken(id)` (credential tylko w stanie ekranu, czyszczony przy wyjściu), QR 260 px, nazwa obiektu, termin, „Pokaż ten kod operatorowi przy wejściu i wyjściu”, „Kod ważny do …”, „Odśwież kod”. Na Androidzie przycisk „Wejście przez NFC” → `/reservations/{id}/nfc` (ekran robi MOBILE-4).
- Żaden ekran nie był uruchomiony w aplikacji (bez `expo start` / dev builda) — tylko typecheck.

## Niezrobione (i dlaczego)
- Test na prawdziwym API — backend niedostępny.
- Test ekranów na telefonie — brak dev builda / prośby o uruchomienie.

## Zmienione pliki
- `mobile/src/features/reservations/format.ts` (daty z offsetem, formatowanie, etykiety typów/statusów)
- `mobile/src/features/reservations/slots.ts`
- `mobile/src/mocks/reservations.ts`
- `mobile/app/(user)/facility/[id]/book.tsx`
- `mobile/app/(user)/reservations/index.tsx`
- `mobile/app/(user)/reservations/[id]/index.tsx`
- `mobile/app/(user)/reservations/[id]/qr.tsx`
- `RaportyAgentow/mobile-3-rezerwacje.md`
- Cudze pliki: brak zmian.

## Testy (komendy + wynik)
- `npx tsc --noEmit` (w `mobile/`) — 0 błędów po każdym kroku (dwa błędy typów po drodze poprawione przed commitem).
- Skrypt node na skompilowanym `slots.ts` (w katalogu tymczasowym, nie w repo): dzień z AVAILABLE 15–21, UNAVAILABLE 17–18:30, rezerwacją 19–20 i anulowaną 15–16 → 15:00–16:30 free, 17:00–18:00 unavailable, 18:30 free, 19:00–19:30 taken, 20:00–20:30 free; `isValidSelection`: 2 sloty = true, 1 slot = false, przez blokadę = false, przez zajęte = false; dzień bez dostępności = []; sloty sprzed „teraz” = unavailable. Offset: `2030-01-15T16:00:00+01:00`.
- Nie uruchamiano: `expo start`, aplikacji na urządzeniu, prawdziwego backendu.

## Mocki (co jest w moim pliku mocków)
`src/mocks/reservations.ts` (wszystko `// MOCK`, dane w pamięci do restartu):
- `GET /facilities/:id/availability` — każdy z 14 dni AVAILABLE 15:00–21:00; pojutrze UNAVAILABLE 17:00–18:30 („Zawody szkolne”).
- `POST /reservations` — `MIN_DURATION_NOT_MET` (< 60 min), `SLOT_UNAVAILABLE` (poza dostępnością), `RESERVATION_CONFLICT` (kolizja z CONFIRMED); sukces dopisuje rezerwację.
- `GET /reservations/me`, `GET /reservations/:id`, `POST /reservations/:id/cancel` (tylko CONFIRMED przed startem), `POST /reservations/:id/access-token` (losowy credential, `validUntil` = koniec rezerwacji).
- Seed: 3 nadchodzące (Boisko Orlik `…f01` jutro 17:00–18:30 grupowa i za 3 dni 19–20; Sala gimnastyczna `…f02` pojutrze 16–17), 1 zakończona, 1 anulowana. Id obiektów zgodne z mockami MOBILE-2 — „zajęte” sloty widać na Orliku jutro i za 3 dni.

## Potrzebne od backendu / od innych agentów
- **Backend — zajęte terminy innych osób:** kontrakt `GET /facilities/{id}/availability` zwraca tylko AVAILABLE/UNAVAILABLE. Kalendarz oznacza jako „zajęte” wyłącznie rezerwacje zalogowanego użytkownika (z `GET /reservations/me`). Żeby pokazać terminy zajęte przez innych, backend musi je udostępnić (np. pole/endpoint z zajętymi przedziałami bez danych osobowych) — do decyzji backendu i aktualizacji ARCHITECTURE.md. Do tego czasu kolizję wyłapie `RESERVATION_CONFLICT` przy zapisie (obsłużone).
- **Backend — potwierdzić założenia z `types.ts`:** `facilityName` w obiekcie rezerwacji (bez niego UI pokazuje „Obiekt sportowy”), odpowiedź access-token `{credential, validFrom, validUntil}`, odpowiedź availability jako tablica `AvailabilitySlot`, `/cancel` zwraca `Reservation`, kody `SLOT_UNAVAILABLE`, `RESERVATION_CONFLICT`, `MIN_DURATION_NOT_MET`.
- **Backend:** `participantsCount` dla INDIVIDUAL — wysyłam `1`.
- **MOBILE-4:** ekran `app/(user)/reservations/[id]/nfc.tsx` — przycisk na ekranie QR już do niego prowadzi (`/reservations/{id}/nfc`, tylko Android). Credential pobierz tam przez `issueAccessToken(id)`; uwaga: każde wywołanie unieważnia poprzedni kod, więc QR wygenerowany wcześniej przestanie działać.
- **MOBILE-1:** po połączeniu branchy usunąć `src/mocks/reservations.ts` razem z resztą mocków. `format.ts` i `slots.ts` NIE są mockami (mock tylko importuje z `format.ts`).

## Pytania do człowieka
- Czy „zajęte przez innych” ma być w MVP? Wymaga zmiany kontraktu availability (patrz wyżej).

## Następny krok
- Połączenie `feature/mobile-reservations` z `feature/mobile`, dev build i ręczne przejście ścieżki: obiekt → rezerwacja → szczegóły → QR → anulowanie (na mockach, potem na prawdziwym backendzie).
