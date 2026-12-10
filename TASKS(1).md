# TASKS.md — plan prac

> Zadania są podzielone na małe elementy. Właścicieli należy przypisać imiennie przez zespół.
> Statusy: `TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE`.

## 0. Podział pracy — 4 osoby

Pracujemy równolegle w czterech obszarach. Backend Core oraz Reservations & Access łączymy w jeden obszar i przekazujemy jednej osobie. Dzięki temu czwarta osoba przejmuje testy, integrację i przygotowanie demonstracji. Nazwy „Osoba 1–4” są tymczasowe — zastąpcie je imionami członków zespołu.

| Osoba | Narzędzie | Obszar | Odpowiedzialność |
|---|---|---|---|
| Osoba 1 | Claude Code | Cały Backend | Fundament backendu, PostgreSQL, migracje, logowanie, role, placówki, obiekty, operatorzy, dostępność, rezerwacje, firmy, tokeny QR/NFC i wspólna weryfikacja dostępu |
| Osoba 2 | Claude Code | Panel Web | Panel MOSiR, panel dyrektora, kalendarz, rezerwacje, zarządzanie operatorami, ekran operatora |
| Osoba 3 | Claude Code | QA, integracja i demo | Testy integracyjne i E2E, integracja web/mobile z API, dane demonstracyjne, konfiguracja uruchomienia, test całego scenariusza QR/NFC i przygotowanie stabilnej wersji demo |
| Osoba 4 | OpenCode | Aplikacja Mobilna | React Native/Expo, mapa, lista i szczegóły obiektów, dostępność, rezerwacje, QR i proces NFC po stronie użytkownika |
### Przypisanie zadań z listy

- **Osoba 1 — cały Backend:** B-001–B-056. Odpowiada za wszystkie moduły backendowe i utrzymuje spójność modeli, migracji, autoryzacji oraz kontraktów API. Przed implementacją uzgadnia z Osobami 2 i 4 kontrakty potrzebne frontendom.
- **Osoba 2 — Panel Web:** W-001–W-009.
- **Osoba 3 — QA, integracja i demo:** Q-001–Q-008.
- **Osoba 4 — Aplikacja Mobilna:** M-001–M-010.
- **Wspólne decyzje zespołu:** T-001–T-005. Każda osoba zgłasza ryzyka ze swojego obszaru, ale decyzje zmieniające PRD lub ARCHITECTURE zatwierdza cały zespół.
### Zależności i kolejność

1. Osoba 1 ustala strukturę backendu, konfigurację bazy, autoryzację i kontrakty API. Następnie implementuje moduły placówek, dostępności, rezerwacji i dostępu.
2. Osoba 2 i Osoba 4 mogą od początku budować interfejsy na danych mockowanych, zgodnie z `ARCHITECTURE.md`. Po udostępnieniu endpointów podpinają prawdziwe API.
3. Osoba 3 przygotowuje plan testów, dane demonstracyjne i środowisko integracyjne. Weryfikuje kontrakty API oraz zgłasza błędy właścicielom odpowiednich modułów — nie przejmuje implementacji funkcji backendu ani ekranów.
4. Osoba 2 odpowiada za ekran operatora. Osoba 4 odpowiada za prezentowanie poświadczenia użytkownika. Osoba 1 odpowiada za wspólną weryfikację backendową.
5. Integracja końcowa: logowanie i pobieranie obiektów, następnie dostępność i rezerwacje, na końcu QR/NFC oraz scenariusze end-to-end.
### Zasady współpracy i ograniczania konfliktów

- Każda osoba pracuje na osobnym branchu, np. `feat/backend`, `feat/web-dashboard`, `feat/qa-integration-demo`, `feat/mobile-app`.
- Nie pracujcie równocześnie na tym samym branchu.
- Nie zmieniajcie wspólnych plików konfiguracyjnych, migracji ani kontraktów API bez uzgodnienia z właścicielem danego obszaru.
- Osoba 1 jest właścicielem całego backendu; Osoba 2 — panelu web; Osoba 3 — testów, integracji i demonstracji; Osoba 4 — aplikacji mobilnej.
- Frontendy nie powinny samodzielnie wymyślać endpointów ani formatów odpowiedzi. Jeśli kontrakt jest niejasny, zgłoście pytanie i uzgodnijcie zmianę w `ARCHITECTURE.md`.
- Claude Code i OpenCode muszą czytać `AGENTS.md`, `PRD.md`, `ARCHITECTURE.md` oraz ten `TASKS.md`. `CLAUDE.md` jest dodatkową instrukcją dla Claude Code; OpenCode korzysta przede wszystkim z `AGENTS.md`.
- Po zakończeniu zadania właściciel aktualizuje status w `TASKS.md`, opisuje zmienione pliki i podaje faktycznie uruchomione testy.

### Granice odpowiedzialności — ważne

- Osoba 1 odpowiada za całą logikę backendową, w tym rezerwacje i weryfikację QR/NFC. Nie buduje ekranów web ani mobilnych.
- Osoba 2 nie implementuje logiki przyznawania dostępu — ekran operatora wyświetla wyłącznie wynik zwrócony przez backend.
- Osoba 3 przygotowuje i wykonuje testy oraz integrację; nie przejmuje na stałe implementacji funkcji należących do backendu lub frontendów.
- Osoba 4 nie decyduje, czy użytkownik może wejść — aplikacja prezentuje kod/poświadczenie, a decyzję podejmuje backend.
- QR i NFC używają wspólnej backendowej walidacji dostępu; mobilka używa istniejącego kontraktu dla danego przepływu. Nie zmieniaj API bez uzgodnienia z właścicielem backendu.

---

## 1. Ustalenia i repozytorium

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| T-001 | Potwierdzić strukturę repozytorium i istniejący stack | P0 | Wszyscy | TODO |
| T-002 | Uzgodnić format logowania i JWT/sesji | P0 | Wszyscy | TODO |
| T-003 | Potwierdzić, czy godzina startu kalendarza 14:00 jest globalna czy konfigurowalna | P1 | Wszyscy | TODO |
| T-004 | Potwierdzić okno ważności QR/NFC i bufor przed/po rezerwacji | P1 | Wszyscy | TODO |
| T-005 | Potwierdzić zachowanie przy wymogu 15-minutowej blokady z wyzwania | P0 | Wszyscy | TODO |

## 2. Backend — fundament

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-001 | Utworzyć konfigurację aplikacji Kotlin/JVM | P0 | Osoba 1 | DONE |
| B-002 | Skonfigurować PostgreSQL i migracje | P0 | Osoba 1 | DONE |
| B-003 | Utworzyć encję użytkownika i logowanie | P0 | Osoba 1 | DONE |
| B-004 | Dodać role MOSIR_ADMIN, SCHOOL_DIRECTOR, SCHOOL_OPERATOR, USER | P0 | Osoba 1 | DONE |
| B-005 | Zaimplementować kontrolę dostępu do endpointów | P0 | Osoba 1 | DONE |
| B-006 | Dodać obsługę błędów API w jednym formacie | P1 | Osoba 1 | DONE |

## 3. Placówki i obiekty

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-010 | Model i migracja `schools` | P0 | Osoba 1 | DONE |
| B-011 | Model i migracja `facilities` | P0 | Osoba 1 | DONE |
| B-012 | Endpointy CRUD placówek dla MOSiR | P0 | Osoba 1 | DONE |
| B-013 | Endpointy CRUD/dezaktywacji obiektów dla MOSiR | P0 | Osoba 1 | DONE |
| B-014 | Endpoint generowania jednorazowego tokenu dyrektora | P0 | Osoba 1 | DONE |
| B-015 | Endpoint aktywacji dyrektora | P0 | Osoba 1 | DONE |

## 4. Szkoła i dostępność

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-020 | Model `school_memberships` | P0 | Osoba 1 | DONE |
| B-021 | Dodawanie i usuwanie operatora wejścia przez dyrektora | P0 | Osoba 1 | DONE |
| B-022 | Model `availability_slots` z dwoma statusami | P0 | Osoba 1 | DONE |
| B-023 | Walidacja kroku 30 minut | P0 | Osoba 1 | DONE |
| B-024 | Walidacja minimalnej rezerwacji 60 minut | P0 | Osoba 1 | DONE |
| B-025 | Endpoint odczytu dostępności obiektu | P0 | Osoba 1 | DONE |
| B-026 | Endpoint zapisu dostępności/niedostępności | P0 | Osoba 1 | DONE |
| B-027 | Testy uprawnień operatora — brak dostępu do zarządzania | P0 | Osoba 1 | DONE |

## 5. Rezerwacje

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-030 | Model `reservations` | P0 | Osoba 1 | DONE |
| B-031 | Tworzenie rezerwacji indywidualnej | P0 | Osoba 1 | DONE |
| B-032 | Tworzenie rezerwacji grupowej z liczbą uczestników | P1 | Osoba 1 | DONE |
| B-033 | Wymuszenie ceny 0.00 po stronie backendu | P0 | Osoba 1 | DONE |
| B-034 | Anulowanie rezerwacji | P1 | Osoba 1 | DONE |
| B-035 | Zabezpieczenie przed równoczesną rezerwacją tego samego terminu | P0 | Osoba 1 | DONE |
| B-036 | Lista własnych rezerwacji użytkownika | P1 | Osoba 1 | DONE |
| B-037 | Testy kolizji, czasu i dostępności | P0 | Osoba 1 | DONE |

## 6. Rezerwacje firmowe cykliczne

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-040 | Model `companies` | P1 | Osoba 1 | DONE |
| B-041 | Model `reservation_series` | P1 | Osoba 1 | DONE |
| B-042 | Generowanie dat wystąpień serii | P1 | Osoba 1 | DONE |
| B-043 | Wykrywanie kolizji dla wszystkich wystąpień | P1 | Osoba 1 | DONE |
| B-044 | Zapis wystąpień jako osobnych rezerwacji | P1 | Osoba 1 | DONE |
| B-045 | Anulowanie serii lub przyszłych wystąpień | P2 | Osoba 1 | DONE |

## 7. QR/NFC

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-050 | Model `access_tokens` | P0 | Osoba 1 | DONE |
| B-051 | Generowanie losowego tokenu dostępu | P0 | Osoba 1 | DONE |
| B-052 | Weryfikacja tokenu, rezerwacji, czasu i obiektu | P0 | Osoba 1 | DONE |
| B-053 | Unieważnianie tokenu po anulowaniu rezerwacji | P0 | Osoba 1 | DONE |
| B-054 | Endpoint wejścia i wyjścia | P1 | Osoba 1 | DONE |
| B-055 | Testy tokenu wygasłego, unieważnionego i niepasującego do obiektu | P0 | Osoba 1 | DONE |
| B-056 | Nie tworzyć tabeli `access_logs` | P0 | Osoba 1 | DONE — decyzja |
| B-057 | Challenge QR operatora: 60 s, hash-only, jedno użycie, status i retencja 5 min | P0 | Osoba 1 | DONE |
| B-058 | Check-in mieszkańca: własność tokenu, rezerwacja, czas, obiekt i kierunek | P0 | Osoba 1 | DONE |

## 8. Aplikacja mobilna

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| M-001 | Konfiguracja Expo i TypeScript | P0 | Osoba 4 | TODO |
| M-002 | Logowanie i profil | P0 | Osoba 4 | TODO |
| M-003 | Mapa obiektów | P0 | Osoba 4 | TODO |
| M-004 | Lista i szczegóły obiektu | P0 | Osoba 4 | TODO |
| M-005 | Kalendarz dostępności w krokach 30 min | P0 | Osoba 4 | TODO |
| M-006 | Formularz rezerwacji indywidualnej | P0 | Osoba 4 | TODO |
| M-007 | Formularz rezerwacji grupowej | P1 | Osoba 4 | TODO |
| M-008 | Lista rezerwacji | P1 | Osoba 4 | TODO |
| M-009 | QR operatora → skan użytkownika → check-in i wynik | P0 | Osoba 4 | DONE — kod; brak testu urządzeń |
| M-010 | Android HCE użytkownika + czytnik NFC operatora, fallback QR | P1 | Osoba 4 | DONE — kod; brak testu urządzeń |

## 9. Panel webowy

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| W-001 | Konfiguracja aplikacji webowej | P0 | Osoba 2 | DONE — React + Vite + React Router; `npm run build` OK |
| W-002 | Logowanie i routing według roli | P0 | Osoba 2 | IN_PROGRESS — UI gotowe na mockach (+ aktywacja dyrektora); czeka na API i T-002 |
| W-003 | Panel MOSiR — placówki | P0 | Osoba 2 | IN_PROGRESS — UI gotowe na mockach; czeka na API |
| W-004 | Panel MOSiR — obiekty | P0 | Osoba 2 | IN_PROGRESS — UI gotowe na mockach; czeka na API |
| W-005 | Panel szkoły — kalendarz dostępności | P0 | Osoba 2 | IN_PROGRESS — widok tygodnia (przeciąganie), UI gotowe na mockach; czeka na API i T-003 |
| W-006 | Panel szkoły — rezerwacje | P1 | Osoba 2 | IN_PROGRESS — UI gotowe na mockach; brak endpointu listy rezerwacji szkoły w ARCHITECTURE |
| W-007 | Zarządzanie operatorami wejścia | P1 | Osoba 2 | IN_PROGRESS — UI gotowe na mockach; czeka na API |
| W-008 | Formularz rezerwacji cyklicznej firmy | P1 | Osoba 2 | IN_PROGRESS — UI gotowe na mockach; czeka na API |
| W-009 | Dedykowany ekran operatora QR/NFC | P0 | Osoba 2 | USUNIĘTE z panelu web na prośbę (zaślepka, trasa `/operator` i link z MOSiR wycofane). **Do decyzji zespołu**: gdzie powstanie ekran skanera — ARCHITECTURE §4/§9.3/§9.7 nadal go wymaga |
| W-010 | Plan lekcji (ręcznie lub z CSV) nakładany na semestr/rok → blokady UNAVAILABLE po zatwierdzeniu przez dyrektora | P2 | Osoba 2 | IN_PROGRESS — UI gotowe na mockach. **Zmiana zakresu**: PRD/AGENTS wyłączają to z MVP (N-002–N-004) — wymaga akceptacji zespołu |
| W-011 | Panel MOSiR — mapa placówek i obiektów (OpenFreeMap + MapLibre, filtry typów, dymki ze szczegółami) | P2 | Osoba 2 | IN_PROGRESS — UI gotowe na mockach (`GET /admin/schools`, `GET /admin/facilities`); dodane na prośbę użytkownika |

## 10. QA, integracja i przygotowanie demo

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| Q-001 | Przygotować checklistę testów akceptacyjnych na podstawie PRD | P0 | Osoba 3 | TODO |
| Q-002 | Przygotować zestaw danych demonstracyjnych: MOSiR, szkoły, obiekty, konta i przykładowe rezerwacje | P0 | Osoba 3 | TODO |
| Q-003 | Przygotować wspólną instrukcję uruchomienia środowiska developerskiego i demonstracyjnego | P1 | Osoba 3 | TODO |
| Q-004 | Zweryfikować integrację panelu web z API na podstawie kontraktów z ARCHITECTURE.md | P0 | Osoba 3 | TODO |
| Q-005 | Zweryfikować integrację aplikacji mobilnej z API na podstawie kontraktów z ARCHITECTURE.md | P0 | Osoba 3 | TODO |
| Q-006 | Przygotować i wykonać test E2E: logowanie → wybór obiektu → rezerwacja → wygenerowanie QR → skan operatora → decyzja backendu | P0 | Osoba 3 | TODO |
| Q-007 | Przygotować i wykonać test E2E ścieżki NFC, z uwzględnieniem dostępności sprzętu lub trybu demonstracyjnego | P1 | Osoba 3 | TODO |
| Q-008 | Przeprowadzić test regresji najważniejszych przepływów i przygotować stabilną wersję do prezentacji hackathonowej | P0 | Osoba 3 | TODO |

## 11. Nice-to-have / poza MVP

| ID | Zadanie | Priorytet | Status |
|---|---|---|---|
| N-001 | Statystyki i raporty MOSiR | Nice-to-have | IN_PROGRESS — pulpit web (MOSiR: wszystkie placówki, dyrektor: jego placówka) gotowy na mockach; wymaga endpointów `GET /admin/stats` i `GET /schools/{id}/stats` (ZAŁOŻENIE, brak w ARCHITECTURE) |
| N-002 | Import CSV | Po MVP | TODO |
| N-003 | Inteligentne przetwarzanie planu lekcji | Po MVP | TODO |
| N-004 | Automatyczne generowanie dostępności z planu | Wyłączone z MVP | TODO |
| N-005 | Rekomendacje obiektów | Po MVP | TODO |
| N-006 | Opinie i oceny | Po MVP | TODO |
| N-007 | Produkcyjna integracja z fizycznym kontrolerem NFC/QR | Po MVP | TODO |

## 11. Definicja ukończenia zadania

Zadanie można oznaczyć jako `DONE`, gdy:
- implementacja spełnia opis,
- uprawnienia są sprawdzane po stronie backendu,
- dodano/zmieniono testy, jeśli dotyczy logiki,
- uruchomiono właściwe testy i zapisano wynik,
- nie zmieniono niepowiązanych plików,
- dokumentacja została zaktualizowana, jeśli zmienił się kontrakt.
