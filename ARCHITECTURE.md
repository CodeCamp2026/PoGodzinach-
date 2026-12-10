# ARCHITECTURE.md — Sport po dzwonku

> Wersja: 0.1 (robocza)
> Stack wynikający z ustaleń zespołu: React Native + Expo + TypeScript, Kotlin/JVM, PostgreSQL, API HTTP/JSON, OpenFreeMap.
> Szczegóły frameworków backendowych i deploymentu należy potwierdzić po sprawdzeniu repozytorium.

## 1. Założenia architektoniczne

- Jeden backend Kotlin/JVM udostępniający REST API.
- Jedna relacyjna baza PostgreSQL.
- Aplikacja mobilna dla mieszkańców.
- Panel webowy dla MOSiR i szkół.
- Dedykowany, uproszczony ekran operatora wejścia.
- Moduł kontroli dostępu: QR challenge oraz Android HCE (iOS korzysta z QR fallbacku).
- Minimalne logi wejść/wyjść dla audytu incydentów (bez logowania nieudanych prób w MVP).
- Bez mikroserwisów na etapie MVP.
- Bez integracji płatności.
- KISS / YAGNI / DRY.

## 2. Stack

| Warstwa | Technologia | Uwagi |
|---|---|---|
| Aplikacja mobilna | React Native, Expo, TypeScript | Mieszkańcy (mapa, rezerwacje, skan QR) i ekran operatora |
| Panel web | TypeScript + framework do potwierdzenia | MOSiR i szkoły |
| Backend | Kotlin/JVM | REST API i reguły biznesowe |
| Baza danych | PostgreSQL | Dane transakcyjne |
| Mapa | OpenFreeMap / kompatybilny renderer | Bez przechowywania kafelków w bazie |
| QR | Generowanie (operator) i skanowanie (mieszkaniec) | Challenge i token weryfikowane przez backend |
| NFC | Android HCE + ISO-DEP/APDU | Telefon mieszkańca emuluje kartę, telefon operatora czyta nieprzezroczysty token; bez NDEF/danych rezerwacji |

## 3. Moduły backendu

1. **Auth** — logowanie, tokeny sesji, aktywacja dyrektora.
2. **Users & Roles** — użytkownicy, role, członkostwo w placówce.
3. **Schools** — placówki szkolne.
4. **Facilities** — obiekty sportowe.
5. **Availability** — ręcznie ustawiane przedziały dostępności/niedostępności.
6. **Reservations** — rezerwacje indywidualne i grupowe.
7. **Reservation Series** — cykliczne rezerwacje firmowe.
8. **Access** — poświadczenia rezerwacji, QR challenge, weryfikacja i logi wejść/wyjść.
9. **Admin** — operacje MOSiR; statystyki poza MVP.

## 4. Role i autoryzacja

Role systemowe:
- `MOSIR_ADMIN`
- `SCHOOL_DIRECTOR`
- `SCHOOL_OPERATOR`
- `USER`

Firma nie musi mieć konta w MVP. Dane firmy są przechowywane przy rezerwacji/serii utworzonej przez dyrektora.

### Uprawnienia

| Operacja | MOSIR_ADMIN | SCHOOL_DIRECTOR | SCHOOL_OPERATOR | USER |
|---|---:|---:|---:|---:|
| Zarządzanie placówkami | Tak | Nie | Nie | Nie |
| Zarządzanie obiektami | Tak | W obrębie szkoły* | Nie | Nie |
| Zarządzanie dostępnością | Tak | W obrębie szkoły | Nie | Nie |
| Zarządzanie pracownikami | Tak | W obrębie szkoły | Nie | Nie |
| Tworzenie rezerwacji dla siebie | Opcjonalnie | Tak | Nie | Tak |
| Tworzenie serii firmowej | Tak | Tak | Nie | Nie |
| QR challenge / czytnik NFC i wynik | Tak | Tak | Tak | Nie |
| Check-in po zeskanowaniu QR | Nie | Nie | Nie | Tak |
| Weryfikacja credentialu odczytanego przez NFC | Tak | W obrębie szkoły | W obrębie szkoły | Nie |
| Podgląd własnych rezerwacji | Tak | Tak | Nie | Tak |
| Podgląd logów wejść/wyjść obiektu | Tak | W obrębie szkoły | Nie | Nie |
| Podgląd własnej historii wejść/wyjść | Tak | Tak | Nie | Tak |
| Raporty/statystyki | Tak | Opcjonalnie | Nie | Nie |

\* Uprawnienia dyrektora do edycji danych obiektu powinny być ograniczone do placówki. MOSiR zachowuje uprawnienia nadrzędne.

Operator ma dostęp wyłącznie do widoku kontroli QR/NFC i wyniku weryfikacji. W trybie NFC otrzymuje token tylko chwilowo od natywnego czytnika i wysyła go do backendu; nie podejmuje samodzielnie decyzji o przyznaniu dostępu. Nie jest to ogólna rola pracownika z dostępem do dashboardu.

## 5. Model danych

Model celowo jest mały. Przechowujemy tylko minimalne logi faktycznych wejść/wyjść (`access_events`) potrzebne do analizy incydentów.

### 5.1 `users`
- `id` UUID PK
- `email` UNIQUE NOT NULL
- `password_hash` NOT NULL
- `first_name`
- `last_name`
- `system_role` ENUM: `MOSIR_ADMIN`, `SCHOOL_DIRECTOR`, `SCHOOL_OPERATOR`, `USER`
- `created_at`
- `updated_at`

Jeżeli użytkownik może mieć różne role w różnych placówkach, role placówkowe powinny być trzymane w `school_memberships`, a `system_role` ograniczyć do ról globalnych. Dla prostego MVP można przyjąć jeden typ konta i członkostwo placówkowe.

### 5.2 `schools`
- `id` UUID PK
- `name` NOT NULL
- `address` NOT NULL
- `latitude`
- `longitude`
- `activation_token_hash` NULL
- `activation_token_expires_at` NULL
- `created_at`
- `updated_at`

Token aktywacyjny jest jednorazowy. Po aktywacji hash tokenu i data wygaśnięcia są czyszczone.

### 5.3 `school_memberships`
- `id` UUID PK
- `school_id` FK → schools
- `user_id` FK → users
- `role` ENUM: `DIRECTOR`, `OPERATOR`
- `created_at`
- UNIQUE (`school_id`, `user_id`)

W MVP operator ma stały, ograniczony zestaw uprawnień: tworzenie QR challenge i odczyt jego statusu. Nie budujemy konfigurowalnego systemu wielu permissionów.

### 5.4 `facilities`
- `id` UUID PK
- `school_id` FK → schools
- `name` NOT NULL
- `type` (np. `PITCH`, `POOL`, `GYM`, `COURT`, `OTHER`)
- `description`
- `address` NULL (domyślnie adres szkoły)
- `latitude`
- `longitude`
- `capacity` NULL
- `is_active` BOOLEAN
- `created_at`
- `updated_at`

### 5.5 `availability_slots`
- `id` UUID PK
- `facility_id` FK → facilities
- `starts_at` TIMESTAMPTZ NOT NULL
- `ends_at` TIMESTAMPTZ NOT NULL
- `status` ENUM: `AVAILABLE`, `UNAVAILABLE`
- `note` NULL
- `created_by` FK → users
- `created_at`
- CHECK (`ends_at` > `starts_at`)

Siatka UI ma krok 30 minut. Minimalna rezerwacja to 60 minut. W bazie przechowujemy przedziały czasu, a nie osobny rekord na każdą połówkę godziny. API waliduje, że początek i koniec wypadają na granicy 30 minut.

Uwaga: należy ustalić strategię dla nieustawionych terminów. Rekomendacja: brak jawnego slotu oznacza niedostępność, czyli „domyślnie zamknięte”.

### 5.6 `companies`
- `id` UUID PK
- `name` NOT NULL
- `contact_name` NULL
- `contact_email` NULL
- `contact_phone` NULL
- `notes` NULL
- `created_at`

Nie ma logowania firmy w MVP.

### 5.7 `reservation_series`
- `id` UUID PK
- `company_id` FK → companies
- `facility_id` FK → facilities
- `created_by` FK → users (dyrektor)
- `weekday` (1–7)
- `starts_at_local` TIME
- `ends_at_local` TIME
- `valid_from` DATE
- `valid_until` DATE
- `participants_count` INT NULL
- `status` ENUM: `ACTIVE`, `CANCELLED`
- `created_at`

Seria jest definicją cykliczności. Konkretne wystąpienia zapisujemy w `reservations`.

### 5.8 `reservations`
- `id` UUID PK
- `facility_id` FK → facilities
- `user_id` FK → users NULL (dla rezerwacji utworzonej przez dyrektora dla firmy)
- `company_id` FK → companies NULL
- `series_id` FK → reservation_series NULL
- `type` ENUM: `INDIVIDUAL`, `GROUP`, `COMPANY`
- `starts_at` TIMESTAMPTZ NOT NULL
- `ends_at` TIMESTAMPTZ NOT NULL
- `participants_count` INT NOT NULL DEFAULT 1
- `price` NUMERIC(10,2) NOT NULL DEFAULT 0.00
- `status` ENUM: `CONFIRMED`, `CANCELLED`, `EXPIRED`
- `created_by` FK → users
- `created_at`
- `updated_at`

Walidacja: `price` musi wynosić 0.00 w MVP. Brak płatności.

### 5.9 `reservation_participants`
- `id` UUID PK
- `reservation_id` FK → reservations
- `user_id` FK → users NULL
- `display_name` NULL
- `created_at`

W MVP można zapisać liczbę uczestników bez tworzenia kont dla wszystkich. Tabela jest potrzebna dopiero wtedy, gdy zespół zdecyduje o indywidualnych zaproszeniach/kodach.

### 5.10 `access_tokens`
- `id` UUID PK
- `reservation_id` FK → reservations
- `user_id` FK → users NULL
- `token_hash` UNIQUE NOT NULL
- `valid_from` TIMESTAMPTZ NOT NULL
- `valid_until` TIMESTAMPTZ NOT NULL
- `revoked_at` TIMESTAMPTZ NULL
- `created_at`

Token/credential surowy zwracamy tylko podczas wydania i nie zapisujemy go w bazie. Aplikacja mieszkańca wysyła je w check-inie (8.7); backend weryfikuje je na podstawie bezpiecznie przechowywanego tokenu (np. jego hasha).

### 5.11 `access_challenges` (stan krótkotrwały)
- `id` UUID PK
- `facility_id` FK → facilities
- `direction` ENUM: `ENTRY`, `EXIT`
- `code_hash` UNIQUE NOT NULL
- `created_by` FK → users (pracownik)
- `expires_at` TIMESTAMPTZ NOT NULL
- `status` ENUM: `PENDING`, `GRANTED`, `DENIED` (`EXPIRED` wynika z czasu)

Bez `user_id`, `reservation_id` i innych danych mieszkańca. Retencja: wiersz usuwamy najpóźniej 5 minut po `expires_at`; nie archiwizujemy go i nie raportujemy z niego.

### 5.12 `access_events` (logi wejść/wyjść)
- `id` UUID PK
- `facility_id` FK → facilities
- `reservation_id` FK → reservations NULL
- `user_id` FK → users NULL (użytkownik, który wszedł/wyszedł)
- `direction` ENUM: `ENTRY`, `EXIT`
- `method` ENUM: `QR`, `NFC`
- `result` ENUM: `GRANTED`, `DENIED`
- `reason` NULL
- `created_at` TIMESTAMPTZ NOT NULL

Zapisujemy zdarzenia kontroli dostępu (minimalnie: faktyczne wejścia/wyjścia `GRANTED`) w celu analizy incydentów, np. uszkodzeń obiektu. Dane osobowe ograniczone do identyfikatora użytkownika i danych profilu pobieranych przez join (bez duplikowania PII w logu). Dostęp do logów obiektu mają tylko MOSiR i dyrektor właściwej placówki; użytkownik widzi wyłącznie własną historię.

## 6. Reguły czasu i dostępności

- Sloty UI: co 30 minut.
- Minimalna rezerwacja: 60 minut.
- Wszystkie czasy API przesyłane jako ISO-8601 z offsetem lub `Z`.
- Strefa lokalna obiektów: `Europe/Warsaw`.
- `starts_at` i `ends_at` muszą być na granicy 30 minut.
- `ends_at` musi być późniejsze od `starts_at`.
- Długość rezerwacji >= 60 minut.
- Rezerwacja musi mieścić się w dostępnych przedziałach.
- Rezerwacja nie może kolidować z inną aktywną rezerwacją.
- Zalecane zabezpieczenie PostgreSQL: exclusion constraint na `facility_id` i zakres czasu dla rezerwacji aktywnych, ewentualnie transakcja z blokadą wiersza. Nie polegaj wyłącznie na walidacji w UI.

### Dwa statusy dostępności

W API i bazie status dostępności to tylko:
- `AVAILABLE`
- `UNAVAILABLE`

Nie dodawaj trzeciego statusu „zajęte przez szkołę”. Zajętość rezerwacyjna jest reprezentowana przez rezerwację, a niedostępność przez `UNAVAILABLE`.

## 7. API — konwencje

- REST, JSON.
- Prefix: `/api/v1`.
- UUID jako identyfikatory.
- Daty/czasy ISO-8601.
- Błędy w spójnym formacie:
```json
{
  "code": "SLOT_UNAVAILABLE",
  "message": "Wybrany termin nie jest dostępny."
}
```
- Endpointy chronione wymagają sesji/JWT.
- Backend zawsze weryfikuje role i zakres placówki.
- Nie ufaj `userId`, `schoolId` ani cenie przesłanym przez klienta bez autoryzacji/walidacji.

## 8. Kontrakty endpointów

Poniższe endpointy są kontraktem projektowym MVP. Dokładne nazwy można dostosować do konwencji istniejącego repozytorium, zachowując semantykę i uprawnienia.

### 8.1 Auth

| Method | Endpoint | Dostęp | Opis |
|---|---|---|---|
| POST | `/api/v1/auth/login` | Publiczny | Logowanie email/hasło |
| POST | `/api/v1/auth/logout` | Zalogowany | Wylogowanie/unieważnienie sesji |
| POST | `/api/v1/auth/activate-director` | Publiczny, token | Aktywacja konta dyrektora jednorazowym tokenem |
| GET | `/api/v1/auth/me` | Zalogowany | Dane bieżącego użytkownika i role |

`POST /auth/activate-director`
```json
{
  "activationToken": "one-time-token",
  "email": "dyrektor@example.pl",
  "password": "strong-password",
  "firstName": "Jan",
  "lastName": "Kowalski"
}
```

### 8.2 MOSiR — placówki i obiekty

| Method | Endpoint | Dostęp | Opis |
|---|---|---|---|
| GET | `/api/v1/admin/schools` | MOSIR_ADMIN | Lista placówek |
| POST | `/api/v1/admin/schools` | MOSIR_ADMIN | Utworzenie placówki |
| GET | `/api/v1/admin/schools/{schoolId}` | MOSIR_ADMIN | Szczegóły placówki |
| PATCH | `/api/v1/admin/schools/{schoolId}` | MOSIR_ADMIN | Edycja placówki |
| POST | `/api/v1/admin/schools/{schoolId}/activation-token` | MOSIR_ADMIN | Wygenerowanie tokenu aktywacyjnego |
| GET | `/api/v1/admin/facilities` | MOSIR_ADMIN | Lista wszystkich obiektów |
| POST | `/api/v1/admin/schools/{schoolId}/facilities` | MOSIR_ADMIN | Dodanie obiektu do placówki |
| PATCH | `/api/v1/admin/facilities/{facilityId}` | MOSIR_ADMIN | Edycja obiektu |
| DELETE | `/api/v1/admin/facilities/{facilityId}` | MOSIR_ADMIN | Dezaktywacja/archiwizacja obiektu |

Przykład `POST /admin/schools`
```json
{
  "name": "Szkoła Podstawowa nr 10",
  "address": "Lublin, ul. Przykładowa 10",
  "latitude": 51.246,
  "longitude": 22.568
}
```

Przykład `POST /admin/schools/{schoolId}/facilities`
```json
{
  "name": "Boisko Orlik",
  "type": "PITCH",
  "description": "Boisko wielofunkcyjne",
  "capacity": 20,
  "latitude": 51.246,
  "longitude": 22.568
}
```

### 8.3 Panel szkoły — obiekty, pracownicy, dostępność

| Method | Endpoint | Dostęp | Opis |
|---|---|---|---|
| GET | `/api/v1/schools/{schoolId}/facilities` | Dyrektor, MOSIR_ADMIN | Obiekty placówki |
| GET | `/api/v1/schools/{schoolId}/members` | Dyrektor, MOSIR_ADMIN | Lista członków placówki |
| POST | `/api/v1/schools/{schoolId}/members` | Dyrektor | Dodanie operatora wejścia |
| DELETE | `/api/v1/schools/{schoolId}/members/{userId}` | Dyrektor | Odebranie dostępu operatorowi |
| GET | `/api/v1/facilities/{facilityId}/availability` | Zalogowany / publiczny odczyt do ustalenia | Dostępność obiektu w zakresie dat |
| PUT | `/api/v1/schools/{schoolId}/facilities/{facilityId}/availability` | Dyrektor, MOSIR_ADMIN | Zapis/zmiana przedziałów dostępności |
| POST | `/api/v1/schools/{schoolId}/facilities/{facilityId}/unavailability` | Dyrektor, MOSIR_ADMIN | Dodanie blokady niedostępności |
| DELETE | `/api/v1/availability/{slotId}` | Dyrektor, MOSIR_ADMIN | Usunięcie przedziału dostępności/blokady |

Operatora dodaje się do placówki z rolą `SCHOOL_OPERATOR`; nie konfiguruje się mu indywidualnych permissionów w MVP.

Przykład `PUT /schools/{schoolId}/facilities/{facilityId}/availability`
```json
{
  "slots": [
    {
      "startsAt": "2027-01-12T16:00:00+01:00",
      "endsAt": "2027-01-12T20:00:00+01:00",
      "status": "AVAILABLE"
    },
    {
      "startsAt": "2027-01-12T20:00:00+01:00",
      "endsAt": "2027-01-12T22:00:00+01:00",
      "status": "UNAVAILABLE",
      "note": "Zamknięcie obiektu"
    }
  ]
}
```

### 8.4 Publiczny katalog i mapa

| Method | Endpoint | Dostęp | Opis |
|---|---|---|---|
| GET | `/api/v1/facilities` | Publiczny | Lista aktywnych obiektów |
| GET | `/api/v1/facilities/{facilityId}` | Publiczny | Szczegóły obiektu |
| GET | `/api/v1/facilities/{facilityId}/availability` | Publiczny | Dostępne terminy w zakresie dat |

Przykładowe query:
`GET /api/v1/facilities?type=PITCH&lat=51.246&lng=22.568&radiusKm=10`

### 8.5 Rezerwacje indywidualne i grupowe

| Method | Endpoint | Dostęp | Opis |
|---|---|---|---|
| POST | `/api/v1/reservations` | USER | Utworzenie rezerwacji |
| GET | `/api/v1/reservations/me` | Zalogowany | Własne rezerwacje |
| GET | `/api/v1/reservations/{reservationId}` | Właściciel, dyrektor placówki, MOSIR_ADMIN | Szczegóły rezerwacji |
| POST | `/api/v1/reservations/{reservationId}/cancel` | Właściciel, dyrektor placówki, MOSIR_ADMIN | Anulowanie |
| POST | `/api/v1/reservations/{reservationId}/participants` | Organizator | Dodanie uczestników — jeśli włączone w MVP |

Przykład `POST /reservations`
```json
{
  "facilityId": "UUID",
  "type": "GROUP",
  "startsAt": "2027-01-12T16:00:00+01:00",
  "endsAt": "2027-01-12T17:00:00+01:00",
  "participantsCount": 8
}
```

Backend sam ustawia `price = 0.00` i `status = CONFIRMED` po pomyślnej walidacji. Nie przyjmuj ceny od klienta.

### 8.6 Rezerwacje cykliczne dla firm

| Method | Endpoint | Dostęp | Opis |
|---|---|---|---|
| POST | `/api/v1/company-reservation-series` | Dyrektor, MOSIR_ADMIN | Utworzenie serii rezerwacji dla firmy |
| GET | `/api/v1/company-reservation-series` | Dyrektor, MOSIR_ADMIN | Lista serii w zakresie uprawnień |
| GET | `/api/v1/company-reservation-series/{seriesId}` | Dyrektor, MOSIR_ADMIN | Szczegóły serii i wystąpień |
| PATCH | `/api/v1/company-reservation-series/{seriesId}` | Dyrektor, MOSIR_ADMIN | Zmiana danych serii; nie nadpisuj konfliktów bez jawnej walidacji |
| POST | `/api/v1/company-reservation-series/{seriesId}/cancel` | Dyrektor, MOSIR_ADMIN | Anulowanie serii/przyszłych wystąpień |

Przykład:
```json
{
  "company": {
    "name": "Sport Club Lublin",
    "contactName": "Anna Nowak",
    "contactEmail": "kontakt@example.pl"
  },
  "facilityId": "UUID",
  "weekday": 2,
  "startsAtLocal": "18:00",
  "endsAtLocal": "20:00",
  "validFrom": "2027-01-01",
  "validUntil": "2027-03-31",
  "participantsCount": 20
}
```

Backend generuje konkretne wystąpienia i najpierw sprawdza wszystkie konflikty. Domyślna polityka: jeśli choć jedno wystąpienie koliduje, nie zapisuj serii automatycznie; zwróć listę konfliktowych dat do decyzji dyrektora.

### 8.7 Kontrola dostępu — QR challenge i NFC

**Główna zasada:** backend jest jedynym miejscem odpowiedzialnym za decyzję. QR pozostaje w kierunku operator → mieszkaniec: pracownik wyświetla jednorazowy challenge, mieszkaniec skanuje go i wysyła swoje poświadczenie, a pracownik odpytuje wynik. NFC jest alternatywnym kanałem Android HCE, bez zmiany kontraktu API.

| Method | Endpoint | Dostęp | Opis |
|---|---|---|---|
| POST | `/api/v1/reservations/{reservationId}/access-token` | Właściciel/organizator | Wydanie poświadczenia dostępu do rezerwacji |
| GET | `/api/v1/access/my-tokens` | USER | Lista uprawnień użytkownika |
| POST | `/api/v1/access/challenges` | SCHOOL_OPERATOR, SCHOOL_DIRECTOR, MOSIR_ADMIN (w zakresie obiektu) | Utworzenie challenge |
| GET | `/api/v1/access/challenges/{challengeId}` | Twórca challenge | Status challenge |
| POST | `/api/v1/access/check-in` | USER | Zgłoszenie wejścia/wyjścia po zeskanowaniu kodu |
| POST | `/api/v1/access/verify` | SCHOOL_OPERATOR, SCHOOL_DIRECTOR, MOSIR_ADMIN (w zakresie obiektu) | Istniejąca weryfikacja tokenu odczytanego przez NFC (`method: NFC`) |

#### Utworzenie challenge

```json
{ "facilityId": "UUID", "direction": "ENTRY" }
```
`direction`: `ENTRY` albo `EXIT`. Odpowiedź:
```json
{ "challengeId": "UUID", "code": "opaque-random-code", "expiresAt": "2027-01-12T16:00:00+01:00" }
```

Kod QR zawiera `pgd-access:v1:<code>`. `code` ma co najmniej 128 bitów z generatora kryptograficznego, backend przechowuje tylko jego hash, a ważność wynosi 60 sekund.

#### Check-in mieszkańca

```json
{ "challengeCode": "opaque-random-code", "credential": "opaque-random-token" }
```
`challengeCode` to część po prefiksie `pgd-access:v1:`. Backend sprawdza challenge, to, czy poświadczenie należy do zalogowanego użytkownika, jego ważność, rezerwację, obiekt (z challenge) i kierunek.

Pierwsze zgłoszenie do niewygasłego challenge `PENDING` atomowo ustawia `GRANTED` albo `DENIED` i zużywa kod. Kolejne zwracają błąd `CHALLENGE_USED`, a po terminie `CHALLENGE_EXPIRED`.

Odpowiedź przy przyznaniu dostępu:
```json
{
  "granted": true,
  "result": "ACCESS_GRANTED",
  "reservationId": "UUID",
  "facilityName": "Boisko Orlik",
  "validUntil": "2027-01-12T17:00:00+01:00"
}
```

Odpowiedź przy odmowie:
```json
{
  "granted": false,
  "result": "ACCESS_DENIED",
  "reason": "TOKEN_EXPIRED"
}
```

#### Status dla pracownika

```json
{ "challengeId": "UUID", "status": "PENDING" }
```
`status`: `PENDING`, `GRANTED`, `DENIED`, `EXPIRED`. Odpowiedź nie zawiera danych mieszkańca ani rezerwacji.

#### NFC — Android HCE

1. Mieszkaniec otwiera ekran rezerwacji i aktywuje kartę HCE. Aplikacja używa istniejącego, nieprzezroczystego credentialu dostępu.
2. Natywny `HostApduService` udostępnia credential przez ISO-DEP/APDU tylko po wybraniu aplikacji (AID `F05047445A414343`), przez maks. 60 sekund i jeden odczyt. Credential jest tylko w pamięci na czas ekranu; protokół nie zawiera danych osobowych, rezerwacji ani obiektu. Nie używamy NDEF.
3. Telefon operatora odczytuje credential i wysyła istniejącym requestem `POST /api/v1/access/verify`: `{ "credential": "…", "method": "NFC", "facilityId": "UUID" }`.
4. Backend sprawdza sesję i członkostwo operatora przy obiekcie, a następnie weryfikuje token, rezerwację, czas i obiekt wspólną logiką `AccessTokenService.evaluateAccess`. Odpowiedź tego endpointu jest decyzją; kierunek wejścia/wyjścia backend rozpoznaje z użycia tokenu.
5. Jeśli telefon nie ma NFC/HCE, NFC jest wyłączone, aplikacja działa w Expo Go albo użytkownik ma iPhone'a, aplikacja kieruje do QR challenge. Expo Go nie zawiera własnego modułu natywnego. Pełne HCE na iOS wymaga osobnego entitlementu Apple; dostępność dla tego zastosowania nie jest gwarantowana.

Androidowy AID jest prywatny dla demonstratora; przed produkcyjnym wdrożeniem należy sprawdzić/uzyskać rejestrację AID. HCE wymaga fizycznych telefonów z NFC i własnego development builda.

#### Diagram przepływu

```mermaid
sequenceDiagram
    participant STAFF as OPERATOR
    participant USER as USER
    participant BACKEND as BACKEND

    STAFF->>BACKEND: POST /access/challenges (facilityId, direction)
    BACKEND-->>STAFF: challengeId, code, expiresAt
    STAFF->>USER: Wyświetla QR
    USER->>BACKEND: POST /access/check-in (challengeCode, credential)
    BACKEND->>BACKEND: Weryfikuje i zużywa challenge
    BACKEND-->>USER: ACCESS_GRANTED albo ACCESS_DENIED
    STAFF->>BACKEND: GET /access/challenges/{challengeId}
    BACKEND-->>STAFF: PENDING / GRANTED / DENIED / EXPIRED
```

Challenge to krótkotrwały stan operacyjny (5.11), a nie historia wejść. Faktyczne wejścia/wyjścia są zapisywane jako minimalne `access_events` (5.12), aby MOSiR i dyrektor obiektu mogli sprawdzić, kto korzystał z obiektu w danym czasie.

#### Logi wejść/wyjść

| Method | Endpoint | Dostęp | Opis |
|---|---|---|---|
| GET | `/api/v1/facilities/{facilityId}/access-events` | MOSIR_ADMIN, SCHOOL_DIRECTOR (w obrębie szkoły) | Ostatnie wejścia/wyjścia na obiekcie (z datami i danymi użytkownika) |
| GET | `/api/v1/access/my-history` | Zalogowany | Własna historia wejść/wyjść |

Query params (opcjonalne):
- `limit` — liczba rekordów (domyślnie 50, max 200).

Przykład odpowiedzi:
```json
{
  "items": [
    {
      "id": "UUID",
      "facilityId": "UUID",
      "facilityName": "Boisko Orlik",
      "reservationId": "UUID",
      "userId": "UUID",
      "userFirstName": "Jan",
      "userLastName": "Kowalski",
      "userEmail": "jan@example.pl",
      "direction": "ENTRY",
      "method": "QR",
      "result": "GRANTED",
      "reason": null,
      "createdAt": "2027-01-12T16:01:00Z"
    }
  ]
}
```

Backend zapisuje zdarzenie po udanym przyznaniu dostępu (QR check-in i NFC verify). Endpointy logów są tylko do odczytu.

## 9. Przepływy użytkownika

### 9.1 Dodanie szkoły i obiektu
1. MOSiR loguje się do panelu.
2. Tworzy placówkę.
3. Dodaje obiekt/obiekty z typem i lokalizacją.
4. Generuje jednorazowy token aktywacyjny dyrektora.
5. Przekazuje token dyrektorowi poza systemem.

### 9.2 Aktywacja dyrektora
1. Dyrektor otwiera ekran aktywacji.
2. Wprowadza token, email i własne hasło.
3. Backend weryfikuje token aktywacyjny, jego ważność i jednorazowość.
4. Tworzy konto i członkostwo `DIRECTOR`.
5. Unieważnia token aktywacyjny.

### 9.3 Nadanie dostępu operatorowi
1. Dyrektor otwiera listę pracowników.
2. Dodaje użytkownika jako operatora wejścia.
3. Operator loguje się do uproszczonego widoku.
4. Widzi wyłącznie ekran kontroli QR/NFC oraz wynik weryfikacji.
5. Dyrektor może odebrać dostęp.

### 9.4 Ustawienie dostępności
1. Dyrektor wybiera obiekt.
2. Otwiera kalendarz.
3. Zaznacza przedziały w krokach co 30 minut.
4. Minimalny przedział rezerwacyjny wynosi 60 minut.
5. Ustawia status `AVAILABLE` lub `UNAVAILABLE`.
6. Backend sprawdza, czy zmiana nie koliduje z istniejącymi rezerwacjami; nie wolno po cichu unieważniać potwierdzonych rezerwacji.

### 9.5 Rezerwacja mieszkańca
1. Użytkownik otwiera mapę.
2. Wybiera obiekt.
3. Wybiera dzień i dostępny przedział.
4. Wybiera rezerwację indywidualną lub grupową.
5. Dla grupowej podaje liczbę uczestników.
6. Backend ponownie sprawdza dostępność w transakcji.
7. Zapisuje rezerwację z ceną 0,00 zł.
8. Wydaje token dostępu.

### 9.6 Rezerwacja cykliczna firmy
1. Firma kontaktuje się z dyrektorem poza platformą lub w uzgodnionym kanale.
2. Dyrektor ustala obiekt, dni, godziny, zakres dat i liczbę osób.
3. Dyrektor wprowadza dane firmy i serię w panelu.
4. Backend wylicza wystąpienia i sprawdza kolizje.
5. Dyrektor zatwierdza serię.
6. Konkretne rezerwacje pojawiają się w kalendarzu.
7. Poświadczenia dostępu są generowane dla odpowiednich terminów zgodnie z przyjętym sposobem obsługi firmy.

### 9.7 Wejście/wyjście
1. Operator wybiera wejście albo wyjście; aplikacja tworzy challenge i wyświetla QR.
2. Mieszkaniec skanuje kod w swojej aplikacji.
3. Aplikacja mieszkańca wysyła challenge i własne poświadczenie do `/api/v1/access/check-in`.
4. Backend jako jedyne miejsce w systemie weryfikuje challenge, poświadczenie, rezerwację, czas, obiekt i uprawnienia.
5. Przy udanym dostępie backend zapisuje zdarzenie w `access_events` (kto, kiedy, obiekt, kierunek, metoda).
6. Operator widzi jednoznaczną decyzję: zezwolenie albo odmowę. Po 60 s bez zgłoszenia pojawia się nowy kod.

### 9.8 Wejście/wyjście przez NFC
1. Użytkownik wybiera kartę NFC w aplikacji Android; credential pozostaje aktywny w pamięci maks. 60 s i jest dostępny dla jednego odczytu.
2. Operator wybiera tryb NFC i przykłada telefon do telefonu mieszkańca.
3. Aplikacja operatora wysyła odczytany credential i `facilityId` do istniejącego `/api/v1/access/verify` z `method: NFC`.
4. Backend weryfikuje uprawnienie, zwraca decyzję i przy udanym dostępie zapisuje zdarzenie w `access_events`; operator ją wyświetla. Brak obsługi NFC kieruje użytkownika do QR.

## 10. Obsługa błędów

| Kod | Znaczenie |
|---|---|
| `INVALID_CREDENTIALS` | Błędne dane logowania |
| `ACTIVATION_TOKEN_INVALID` | Token aktywacyjny nieprawidłowy |
| `ACTIVATION_TOKEN_EXPIRED` | Token aktywacyjny wygasł |
| `FORBIDDEN` | Brak uprawnień |
| `FACILITY_NOT_FOUND` | Nie znaleziono obiektu |
| `SLOT_UNAVAILABLE` | Termin niedostępny |
| `RESERVATION_CONFLICT` | Kolizja rezerwacji |
| `MIN_DURATION_NOT_MET` | Rezerwacja krótsza niż 60 minut |
| `INVALID_TIME_GRID` | Czas nie jest zgodny z krokiem 30 minut |
| `TOKEN_EXPIRED` | Token dostępu wygasł |
| `TOKEN_REVOKED` | Token dostępu unieważniony |
| `ACCESS_DENIED` | Odmowa dostępu |
| `CHALLENGE_INVALID` | Nieznany kod challenge |
| `CHALLENGE_EXPIRED` | Kod challenge wygasł |
| `CHALLENGE_USED` | Kod challenge został już użyty |

## 11. Bezpieczeństwo i integralność

- Hasła przechowuj jako bezpieczny hash.
- Tokeny aktywacyjne i dostępu generuj kryptograficznie bezpiecznym generatorem.
- Nie używaj ID rezerwacji jako tokenu QR.
- QR challenge: CSPRNG ≥128 bitów, przechowywany tylko hash, 60 sekund, jednorazowy, powiązany z obiektem, kierunkiem i twórcą; nie loguj kodu.
- NFC HCE: nie umieszczaj PII/rezerwacji w APDU; aktywuj kartę na 60 sekund i jeden odczyt, trzymaj credential tylko w pamięci natywnej i wyczyść po wyjściu z ekranu.
- Challenge nie dowodzi fizycznej obecności (kod można przesłać dalej w czasie ważności).
- Ogranicz ważność tokenu dostępu do terminu rezerwacji i uzgodnionego bufora.
- Sprawdzaj role i przynależność do placówki po stronie backendu.
- Weryfikuj dostępność i kolizje w transakcji.
- Nie przyjmuj ceny od klienta; backend ustawia 0.00.
- Nie zapisuj sekretów w logach.
- Logi `access_events` przechowują minimalne dane potrzebne do analizy incydentów (kto, kiedy, obiekt, kierunek, metoda, wynik); nie zapisuj surowych tokenów/challenge kodów.

## 12. Decyzje i ograniczenia

| Temat | Decyzja |
|---|---|
| Architektura | Modularny monolit |
| Baza | PostgreSQL |
| Ceny | Zawsze 0.00 PLN |
| Płatności | Brak |
| Status dostępności | Tylko AVAILABLE / UNAVAILABLE |
| Krok czasu | 30 minut |
| Minimalna rezerwacja | 60 minut |
| Plan lekcji | Bez automatycznego przetwarzania w MVP |
| Harmonogram | Ręcznie ustawiany |
| Pracownik | Wyłącznie ekran kontroli QR challenge/NFC i wyniku |
| Kierunek skanowania | Mieszkaniec skanuje kod pracownika |
| NFC | Android HCE; iOS używa QR, dopóki Apple nie przyzna wymaganego entitlementu |
| Rezerwacje | Indywidualne, grupowe, cykliczne firmowe |
| Firmy | Rezerwacje tworzy dyrektor |
| Access events | Minimalna tabela `access_events` dla faktycznych wejść/wyjść (audyt incydentów) |
| Statystyki MOSiR | Nice-to-have |
| Weryfikacja dostępu | Po stronie backendu; fizyczny zamek może być symulowany w demo |
