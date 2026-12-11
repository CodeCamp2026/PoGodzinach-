# Architektura

## Obraz całości

```mermaid
flowchart LR
    MOB["Aplikacja mobilna<br/>Expo / React Native"] -->|HTTP, JSON| API
    WEB["Panel web<br/>React / Vite"] -->|HTTP, JSON| API
    API["Backend<br/>Kotlin / Ktor"] --> DB[("PostgreSQL 16")]
    MOB --> OSM["OpenStreetMap"]
    WEB --> OFM["OpenFreeMap"]
    WEB --> NOM["Nominatim<br/>wyszukiwanie adresów"]
```

Backend to **modularny monolit**: jedna aplikacja podzielona na moduły, bez mikroserwisów. Przy tej skali łatwiej go uruchomić i utrzymać. Wszystkie reguły i decyzje o uprawnieniach są po stronie serwera; aplikacje tylko je pokazują.

## Technologie

| Warstwa          | Wybór                                              |
| ---------------- | -------------------------------------------------- |
| Mobile           | Expo SDK 58, React Native, TypeScript, expo-router |
| Panel web        | React 19, Vite, TypeScript, React Router, MapLibre |
| Backend          | Kotlin na JVM 21, Ktor, HikariCP                   |
| Baza             | PostgreSQL 16, migracje Flyway                     |
| Uruchamianie     | Docker Compose, skrypt `start.sh`                  |
| Dokumentacja API | OpenAPI i Swagger UI                               |

## Moduły backendu

Katalog `backend/src/main/kotlin/pl/pogodzinach/`.

| Moduł           | Odpowiada za                                         |
| --------------- | ---------------------------------------------------- |
| `auth`, `users` | rejestrację, logowanie, sesje, aktywację dyrektora   |
| `schools`       | placówki, członkostwa, operatorów, uprawnienia       |
| `facilities`    | obiekty i publiczny katalog                          |
| `availability`  | przedziały dostępności                               |
| `reservations`  | rezerwacje i kontrolę kolizji                        |
| `series`        | cykliczne rezerwacje firmowe                         |
| `access`        | poświadczenia, kody QR, weryfikację i historię wejść |
| `stats`         | statystyki wykorzystania                             |

## Model danych

```mermaid
erDiagram
    users ||--o{ school_memberships : ma
    schools ||--o{ school_memberships : ma
    schools ||--o{ facilities : posiada
    facilities ||--o{ availability_slots : ma
    facilities ||--o{ reservations : przyjmuje
    users ||--o{ reservations : rezerwuje
    companies ||--o{ reservation_series : ma
    reservation_series ||--o{ reservations : tworzy
    reservations ||--o{ access_tokens : daje
    facilities ||--o{ access_challenges : wystawia
    facilities ||--o{ access_events : rejestruje
```

| Tabela                                            | Zawartość                                          |
| ------------------------------------------------- | -------------------------------------------------- |
| `users`                                           | konta; hasło tylko jako skrót                      |
| `schools`, `facilities`                           | placówki i obiekty                                 |
| `school_memberships`                              | kto jest dyrektorem lub operatorem w której szkole |
| `availability_slots`                              | przedziały `AVAILABLE` i `UNAVAILABLE`             |
| `reservations`, `reservation_series`, `companies` | rezerwacje, serie i dane firm                      |
| `access_tokens`                                   | poświadczenia rezerwacji, zapisane jako skrót      |
| `access_challenges`                               | krótkotrwałe kody QR                               |
| `access_events`                                   | faktyczne wejścia i wyjścia                        |

Schemat powstaje z migracji w `backend/src/main/resources/db/migration/`, dane demo są w `db/seed/`.

## API

REST pod `/api/v1`, błędy w formacie `{ "code", "message" }`, czasy w ISO-8601, strefa obiektów `Europe/Warsaw`.

| Grupa      | Przykładowe ścieżki                                                                          |
| ---------- | -------------------------------------------------------------------------------------------- |
| Konta      | `/auth/register`, `/auth/login`, `/auth/me`, `/auth/activate-director`                       |
| MOSiR      | `/admin/schools`, `/admin/facilities`, `/admin/stats`                                        |
| Szkoła     | `/schools/{id}/facilities`, `/members`, `/reservations`, `/stats`                            |
| Katalog    | `/facilities`, `/facilities/{id}/availability`                                               |
| Rezerwacje | `/reservations`, `/reservations/me`, `/company-reservation-series`                           |
| Dostęp     | `/access/challenges`, `/access/check-in`, `/access/verify`, `/facilities/{id}/access-events` |

Specyfikacja: [backend/openapi.yaml](../backend/openapi.yaml). Rozstrzygające jest zachowanie kodu; część nowszych ścieżek może nie być jeszcze opisana w specyfikacji.

## Najważniejsze decyzje

| Decyzja                                               | Powód                                                               |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| Jeden backend dla web i mobile                        | jedne reguły i uprawnienia                                          |
| Przedziały czasu zamiast rekordu na każde pół godziny | mniej danych, prostsze zmiany                                       |
| Blokada na poziomie bazy przy rezerwacji              | dwie osoby nie zajmą tego samego terminu                            |
| Kod QR pokazuje pracownik                             | pracownik potrzebuje tylko ekranu, mieszkaniec używa własnego konta |
| Mapy na otwartych danych                              | bez kluczy i opłat                                                  |
