# Raport — MOBILE-2
Aktualizacja: 2026-12-10 16:06
Branch: feature/mobile-map | Ostatni commit: 339be86 (+ ten commit „Update report”)

## Zrobione (działa na prawdziwym API)
- Brak. Backend był niedostępny, a ekranów nie uruchamiano na urządzeniu.

## Zrobione częściowo (na mocku / nieprzetestowane)
Wszystkie ekrany sprawdzono tylko typecheckiem. Nie uruchamiano ich na urządzeniu ani na mockach w aplikacji (dev build jeszcze nie istnieje).
- **Mapa** (`app/(user)/map.tsx`): MapLibre (`Map`, `Camera`, `Marker`, `UserLocation` z v11) ze stylem OpenFreeMap liberty, pinezki z `getFacilities()`. Tap w pinezkę → `FacilityCard` na dole i przycisk „Zamknij”. Tap w kartę → `/facility/<id>`. Lokalizacja przez `expo-location`: brak zgody lub błąd → mapa zostaje na Lublinie (51.2465, 22.5684) bez komunikatu; jest zgoda → kamera przesuwa się na użytkownika, widać jego pozycję. Stany: nakładka ładowania, `ErrorMessage` z „Spróbuj ponownie”, „Brak obiektów do wyświetlenia.”
- **Lista** (`app/(user)/list.tsx`): filtry „Wszystkie / Boisko / Basen / Siłownia / Kort / Inne” → `getFacilities({ type })`, odświeżanie przeciągnięciem, pusty stan „Brak obiektów tego typu”, ładowanie i błąd.
- **Szczegóły** (`app/(user)/facility/[id]/index.tsx`): `getFacility(id)`, tytuł w nagłówku = nazwa, typ, opis, adres (brak → „Adres szkoły”), pojemność, cena 0,00 zł, mała nieruchoma mapka z pinezką, przycisk „Zarezerwuj termin” → `/facility/<id>/book`. Ten ekran robi MOBILE-3 i na moim branchu go nie ma, więc po połączeniu branchy trzeba sprawdzić to przejście.
- **Wspólne** (`src/features/facilities/`), których może użyć MOBILE-3:
  - `typeLabels.ts`: `FACILITY_TYPE_LABELS`, `FACILITY_TYPES`
  - `FacilityCard.tsx`: nazwa, typ, adres, `onPress`
  - `mapShared.tsx`: `MAP_STYLE_URL`, `LUBLIN_CENTER`, `FacilityPin`

## Niezrobione (i dlaczego)
- Nazwa szkoły na karcie i w szczegółach. `Facility` w kontrakcie (ARCHITECTURE.md 5.4 i `types.ts`) ma tylko `schoolId`, bez nazwy. Nie wymyślałem pola; pokazuję adres.
- Test na prawdziwym API, bo backend jest niedostępny.

## Zmienione pliki
- `mobile/src/mocks/facilities.ts`
- `mobile/src/features/facilities/typeLabels.ts`, `FacilityCard.tsx`, `mapShared.tsx`
- `mobile/app/(user)/map.tsx`, `mobile/app/(user)/list.tsx`, `mobile/app/(user)/facility/[id]/index.tsx`
- Zmian w cudzych plikach: brak.

## Testy (komendy + wynik)
- `npx tsc --noEmit` w `mobile/`: 0 błędów po każdym kroku (jeden błąd `StyleSheet.absoluteFillObject` poprawiony na `absoluteFill` przed commitem).
- Nie uruchamiano: `expo start`, buildów, aplikacji na urządzeniu, prawdziwego backendu.

## Mocki (co jest w moim pliku mocków)
- `src/mocks/facilities.ts`: 6 obiektów w Lublinie (PITCH ×2, GYM, POOL, COURT, OTHER), 3 szkoły (`…00aa`, `…00bb`, `…00cc`; `…00aa` = `schoolId` mockowego operatora/dyrektora z `auth.ts`).
  - Handler `GET /facilities` z filtrami `type` i `schoolId`.
  - Handler `GET /facilities/:id`; nieznane id → `FACILITY_NOT_FOUND` (404).
  - Eksportuję `mockFacilities`, więc MOBILE-3 może z niego brać id/nazwy do mocków rezerwacji.

## Potrzebne od backendu / od innych agentów
- Backend: nazwa szkoły w odpowiedzi `GET /facilities` i `GET /facilities/{id}` (np. `schoolName`). Dopóki jej nie ma, aplikacja pokazuje adres.
- Backend: potwierdzenie, że `GET /facilities` zwraca zwykłą tablicę `Facility[]` (bez paginacji).
- MOBILE-1: przy dev buildzie sprawdzić, czy kafelki OpenFreeMap się ładują (wymagany internet, bez klucza).
- MOBILE-3: ekran `app/(user)/facility/[id]/book.tsx` — przycisk w szczegółach już tam prowadzi.

## Pytania do człowieka
- Brak.

## Następny krok
- Połączyć `feature/mobile-map` z `feature/mobile` (MOBILE-1 albo człowiek), uruchomić dev build i przeklikać mapę, listę i szczegóły na mockach, a potem na prawdziwym backendzie.
