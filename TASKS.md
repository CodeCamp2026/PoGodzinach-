# TASKS.md — plan prac

> Zadania są podzielone na małe elementy. Właścicieli należy przypisać imiennie przez zespół.
> Statusy: `TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE`.

## 1. Ustalenia i repozytorium

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| T-001 | Potwierdzić strukturę repozytorium i istniejący stack | P0 | TBD | TODO |
| T-002 | Uzgodnić format logowania i JWT/sesji | P0 | TBD | TODO |
| T-003 | Potwierdzić, czy godzina startu kalendarza 14:00 jest globalna czy konfigurowalna | P1 | TBD | TODO |
| T-004 | Potwierdzić okno ważności QR/NFC i bufor przed/po rezerwacji | P1 | TBD | TODO |
| T-005 | Potwierdzić zachowanie przy wymogu 15-minutowej blokady z wyzwania | P0 | TBD | TODO |

## 2. Backend — fundament

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-001 | Utworzyć konfigurację aplikacji Kotlin/JVM | P0 | TBD | TODO |
| B-002 | Skonfigurować PostgreSQL i migracje | P0 | TBD | TODO |
| B-003 | Utworzyć encję użytkownika i logowanie | P0 | TBD | TODO |
| B-004 | Dodać role MOSIR_ADMIN, SCHOOL_DIRECTOR, SCHOOL_OPERATOR, USER | P0 | TBD | TODO |
| B-005 | Zaimplementować kontrolę dostępu do endpointów | P0 | TBD | TODO |
| B-006 | Dodać obsługę błędów API w jednym formacie | P1 | TBD | TODO |

## 3. Placówki i obiekty

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-010 | Model i migracja `schools` | P0 | TBD | TODO |
| B-011 | Model i migracja `facilities` | P0 | TBD | TODO |
| B-012 | Endpointy CRUD placówek dla MOSiR | P0 | TBD | TODO |
| B-013 | Endpointy CRUD/dezaktywacji obiektów dla MOSiR | P0 | TBD | TODO |
| B-014 | Endpoint generowania jednorazowego tokenu dyrektora | P0 | TBD | TODO |
| B-015 | Endpoint aktywacji dyrektora | P0 | TBD | TODO |

## 4. Szkoła i dostępność

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-020 | Model `school_memberships` | P0 | TBD | TODO |
| B-021 | Dodawanie i usuwanie operatora wejścia przez dyrektora | P0 | TBD | TODO |
| B-022 | Model `availability_slots` z dwoma statusami | P0 | TBD | TODO |
| B-023 | Walidacja kroku 30 minut | P0 | TBD | TODO |
| B-024 | Walidacja minimalnej rezerwacji 60 minut | P0 | TBD | TODO |
| B-025 | Endpoint odczytu dostępności obiektu | P0 | TBD | TODO |
| B-026 | Endpoint zapisu dostępności/niedostępności | P0 | TBD | TODO |
| B-027 | Testy uprawnień operatora — brak dostępu do zarządzania | P0 | TBD | TODO |

## 5. Rezerwacje

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-030 | Model `reservations` | P0 | TBD | TODO |
| B-031 | Tworzenie rezerwacji indywidualnej | P0 | TBD | TODO |
| B-032 | Tworzenie rezerwacji grupowej z liczbą uczestników | P1 | TBD | TODO |
| B-033 | Wymuszenie ceny 0.00 po stronie backendu | P0 | TBD | TODO |
| B-034 | Anulowanie rezerwacji | P1 | TBD | TODO |
| B-035 | Zabezpieczenie przed równoczesną rezerwacją tego samego terminu | P0 | TBD | TODO |
| B-036 | Lista własnych rezerwacji użytkownika | P1 | TBD | TODO |
| B-037 | Testy kolizji, czasu i dostępności | P0 | TBD | TODO |

## 6. Rezerwacje firmowe cykliczne

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-040 | Model `companies` | P1 | TBD | TODO |
| B-041 | Model `reservation_series` | P1 | TBD | TODO |
| B-042 | Generowanie dat wystąpień serii | P1 | TBD | TODO |
| B-043 | Wykrywanie kolizji dla wszystkich wystąpień | P1 | TBD | TODO |
| B-044 | Zapis wystąpień jako osobnych rezerwacji | P1 | TBD | TODO |
| B-045 | Anulowanie serii lub przyszłych wystąpień | P2 | TBD | TODO |

## 7. QR/NFC

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| B-050 | Model `access_tokens` | P0 | TBD | TODO |
| B-051 | Generowanie losowego tokenu dostępu | P0 | TBD | TODO |
| B-052 | Weryfikacja tokenu, rezerwacji, czasu i obiektu | P0 | TBD | TODO |
| B-053 | Unieważnianie tokenu po anulowaniu rezerwacji | P0 | TBD | TODO |
| B-054 | Endpoint wejścia i wyjścia | P1 | TBD | TODO |
| B-055 | Testy tokenu wygasłego, unieważnionego i niepasującego do obiektu | P0 | TBD | TODO |
| B-056 | Nie tworzyć tabeli `access_logs` | P0 | TBD | DONE — decyzja |

## 8. Aplikacja mobilna

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| M-001 | Konfiguracja Expo i TypeScript | P0 | TBD | TODO |
| M-002 | Logowanie i profil | P0 | TBD | TODO |
| M-003 | Mapa obiektów | P0 | TBD | TODO |
| M-004 | Lista i szczegóły obiektu | P0 | TBD | TODO |
| M-005 | Kalendarz dostępności w krokach 30 min | P0 | TBD | TODO |
| M-006 | Formularz rezerwacji indywidualnej | P0 | TBD | TODO |
| M-007 | Formularz rezerwacji grupowej | P1 | TBD | TODO |
| M-008 | Lista rezerwacji | P1 | TBD | TODO |
| M-009 | Prezentacja kodu QR | P0 | TBD | TODO |
| M-010 | Integracja/ekran procesu NFC | P1 | TBD | TODO |

## 9. Panel webowy

| ID | Zadanie | Priorytet | Właściciel | Status |
|---|---|---|---|---|
| W-001 | Konfiguracja aplikacji webowej | P0 | TBD | TODO |
| W-002 | Logowanie i routing według roli | P0 | TBD | TODO |
| W-003 | Panel MOSiR — placówki | P0 | TBD | TODO |
| W-004 | Panel MOSiR — obiekty | P0 | TBD | TODO |
| W-005 | Panel szkoły — kalendarz dostępności | P0 | TBD | TODO |
| W-006 | Panel szkoły — rezerwacje | P1 | TBD | TODO |
| W-007 | Zarządzanie operatorami wejścia | P1 | TBD | TODO |
| W-008 | Formularz rezerwacji cyklicznej firmy | P1 | TBD | TODO |
| W-009 | Dedykowany ekran operatora QR/NFC | P0 | TBD | TODO |

## 10. Nice-to-have / poza MVP

| ID | Zadanie | Priorytet | Status |
|---|---|---|---|
| N-001 | Statystyki i raporty MOSiR | Nice-to-have | TODO |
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
