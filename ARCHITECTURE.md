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
- Moduł kontroli dostępu QR/NFC.
- Bez mikroserwisów na etapie MVP.
- Bez integracji płatności.
- Bez tabeli `access_logs`.
- KISS / YAGNI / DRY.

## 2. Stack

| Warstwa | Technologia | Uwagi |
|---|---|---|
| Aplikacja mobilna | React Native, Expo, TypeScript | Mieszkańcy; mapa, rezerwacje, QR |
| Panel web | TypeScript + framework do potwierdzenia | MOSiR i szkoły |
| Backend | Kotlin/JVM | REST API i reguły biznesowe |
| Baza danych | PostgreSQL | Dane transakcyjne |
| Mapa | OpenFreeMap / kompatybilny renderer | Bez przechowywania kafelków w bazie |
| QR | Biblioteka generująca i skanująca QR | Token weryfikowany przez backend |
| NFC | Integracja z urządzeniem/czytnikiem do ustalenia | W demo możliwa symulacja procesu |

## 3. Moduły backendu

1. **Auth** — logowanie, tokeny sesji, aktywacja dyrektora.
2. **Users & Roles** — użytkownicy, role, członkostwo w placówce.
3. **Schools** — placówki szkolne.
4. **Facilities** — obiekty sportowe.
5. **Availability** — ręcznie ustawiane przedziały dostępności/niedostępności.
6. **Reservations** — rezerwacje indywidualne i grupowe.
7. **Reservation Series** — cykliczne rezerwacje firmowe.
8. **Access** — wydawanie i weryfikacja uprawnień QR/NFC.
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
| Obsługa skanera QR/NFC | Tak | Tak | Tak | Nie |
| Podgląd własnych rezerwacji | Tak | Tak | Nie | Tak |
| Raporty/statystyki | Tak | Opcjonalnie | Nie | Nie |

\* Uprawnienia dyrektora do edycji danych obiektu powinny być ograniczone do placówki. MOSiR zachowuje uprawnienia nadrzędne.

Operator ma dostęp wyłącznie do widoku skanowania QR i obsługi czytnika NFC. Odczytuje dane przekazane przez użytkownika i przesyła je do backendu; nie podejmuje samodzielnie decyzji o przyznaniu dostępu. Nie jest to ogólna rola pracownika z dostępem do dashboardu.

## 5. Model danych

Model celowo jest mały. Nie dodajemy tabeli `access_logs`.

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

W MVP operator ma stały, ograniczony zestaw uprawnień: skanowanie QR i obsługa NFC. Nie budujemy konfigurowalnego systemu wielu permissionów.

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

Token/credential surowy zwracamy tylko podczas wydania i nie zapisujemy go w bazie. Ten sam rodzaj poświadczenia dostępu może zostać przekazany backendowi dwiema drogami: jako zawartość kodu QR albo przez odczyt NFC. QR i NFC są metodami przekazania danych, a nie odrębnymi mechanizmami autoryzacji. Backend w obu przypadkach wykonuje tę samą weryfikację na podstawie bezpiecznie przechowywanego tokenu (np. jego hasha).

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

### 8.7 QR/NFC — dostęp do obiektu

**Główna zasada:** backend jest jedynym miejscem odpowiedzialnym za weryfikację dostępu. Operator pełni funkcję pośrednika: odczytuje dane użytkownika za pomocą QR albo NFC, przesyła je do backendu i wyświetla otrzymany wynik. Operator ani aplikacja operatora nie rozstrzygają samodzielnie, czy użytkownik może wejść.

QR i NFC korzystają z tego samego mechanizmu weryfikacji po stronie backendu. Różni się wyłącznie sposób przekazania poświadczenia dostępu.

| Method | Endpoint | Dostęp | Opis |
|---|---|---|---|
| POST | `/api/v1/reservations/{reservationId}/access-token` | Właściciel/organizator | Wydanie poświadczenia dostępu do rezerwacji |
| GET | `/api/v1/access/my-tokens` | USER | Lista uprawnień użytkownika |
| POST | `/api/v1/access/verify` | SCHOOL_OPERATOR, MOSIR_ADMIN, SCHOOL_DIRECTOR | Wspólna weryfikacja danych odczytanych z QR lub NFC |

#### 1. Weryfikacja QR
1. Użytkownik pokazuje swój kod QR operatorowi.
2. Operator skanuje kod QR.
3. Aplikacja operatora odczytuje poświadczenie zapisane w kodzie i przesyła je do backendu.
4. Backend sprawdza poprawność poświadczenia, jego ważność, powiązaną rezerwację, obiekt i uprawnienia użytkownika.
5. Backend odsyła operatorowi wynik weryfikacji.
6. Operator otrzymuje jednoznaczną informację o zatwierdzeniu albo odrzuceniu dostępu.

#### 2. Weryfikacja NFC
1. Użytkownik przykłada telefon do czytnika NFC operatora.
2. Czytnik/aplikacja operatora odczytuje poświadczenie przekazane przez NFC.
3. Operator przesyła odczytane dane do backendu.
4. Backend przeprowadza tę samą weryfikację co w przypadku QR: sprawdza poświadczenie, jego ważność, powiązaną rezerwację, obiekt i uprawnienia użytkownika.
5. Backend odsyła operatorowi wynik weryfikacji.
6. Operator otrzymuje jednoznaczną informację o zatwierdzeniu albo odrzuceniu dostępu.

#### Wspólny endpoint weryfikacji

`POST /api/v1/access/verify`

Przykładowe żądanie dla QR:
```json
{
  "credential": "opaque-random-token",
  "method": "QR",
  "facilityId": "UUID"
}
```

Przykładowe żądanie dla NFC:
```json
{
  "credential": "opaque-random-token",
  "method": "NFC",
  "facilityId": "UUID"
}
```

Pole `method` informuje backend, w jaki sposób operator odczytał poświadczenie. Nie wybiera innego mechanizmu autoryzacji — logika weryfikacji jest wspólna.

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

#### Diagram przepływu

```mermaid
sequenceDiagram
    participant USER as USER
    participant OPERATOR as OPERATOR
    participant BACKEND as BACKEND

    alt Weryfikacja QR
        USER->>OPERATOR: Pokazuje kod QR
        OPERATOR->>OPERATOR: Skanuje i odczytuje credential
    else Weryfikacja NFC
        USER->>OPERATOR: Przykłada telefon do czytnika NFC
        OPERATOR->>OPERATOR: Odczytuje credential przez NFC
    end
    OPERATOR->>BACKEND: POST /api/v1/access/verify (credential, method, facilityId)
    BACKEND->>BACKEND: Weryfikuje credential i uprawnienia
    BACKEND-->>OPERATOR: ACCESS_GRANTED albo ACCESS_DENIED
    OPERATOR-->>USER: Informacja o wyniku weryfikacji
```

Nie przechowujemy `access_logs`. Weryfikacja nie wymaga tworzenia historii zdarzeń wejścia/wyjścia. Jeżeli w przyszłości będzie potrzebna ewidencja wejść, należy osobno uzgodnić jej zakres i minimalny model danych.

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
4. Widzi wyłącznie skaner QR i obsługę NFC.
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
7. Uprawnienia QR/NFC są generowane dla odpowiednich terminów zgodnie z przyjętym sposobem obsługi firmy.

### 9.7 Wejście/wyjście
1. Operator otwiera ekran skanera.
2. Skanuje kod QR albo odczytuje poświadczenie przez czytnik NFC.
3. Aplikacja operatora przesyła odczytane poświadczenie, metodę odczytu i identyfikator obiektu do wspólnego endpointu `/api/v1/access/verify`.
4. Backend jako jedyne miejsce w systemie weryfikuje poświadczenie, rezerwację, czas, obiekt i uprawnienia użytkownika.
5. Backend zwraca wynik, a operator widzi jednoznaczną decyzję: zezwolenie albo odmowę.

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

## 11. Bezpieczeństwo i integralność

- Hasła przechowuj jako bezpieczny hash.
- Tokeny aktywacyjne i dostępu generuj kryptograficznie bezpiecznym generatorem.
- Nie używaj ID rezerwacji jako tokenu QR.
- Ogranicz ważność tokenu dostępu do terminu rezerwacji i uzgodnionego bufora.
- Sprawdzaj role i przynależność do placówki po stronie backendu.
- Weryfikuj dostępność i kolizje w transakcji.
- Nie przyjmuj ceny od klienta; backend ustawia 0.00.
- Nie zapisuj sekretów w logach.
- Brak tabeli `access_logs` jest świadomym uproszczeniem MVP, ale oznacza brak pełnego audytu prób dostępu.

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
| Pracownik | Wyłącznie skaner QR/NFC |
| Rezerwacje | Indywidualne, grupowe, cykliczne firmowe |
| Firmy | Rezerwacje tworzy dyrektor |
| Access logs | Brak tabeli |
| Statystyki MOSiR | Nice-to-have |
| QR/NFC | Backendowa weryfikacja; urządzenie może być symulowane w demo |
