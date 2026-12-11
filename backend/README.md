# Backend

Kotlin/JVM, REST API (`/api/v1`), PostgreSQL. Modularny monolit.

Moduły w `src/main/kotlin/pl/pogodzinach/` odpowiadają sekcji 3 `ARCHITECTURE.md`.
Migracje: `src/main/resources/db/migration/`.

Framework: Ktor. Migracje: Flyway.

## Lokalna baza i konta demo

Z katalogu głównego repozytorium uruchom PostgreSQL i backend:

```bash
docker compose up -d postgres backend
curl http://localhost:8080/health
```

Compose najpierw czeka na PostgreSQL, wykonuje migracje Flyway w jednorazowym kontenerze,
następnie importuje seed Lublina i dopiero wtedy uruchamia backend. PostgreSQL jest dostępny
z hosta pod `localhost:5433`; backend w Compose łączy się z usługą `postgres` wewnątrz sieci Compose.
Migracje są też sprawdzane przy normalnym starcie backendu.

Seed jest automatyczny wyłącznie w lokalnym Compose i przeznaczony do bazy developerskiej/testowej.
Przy uruchamianiu backendu przez Gradle użyj `./start.sh --gradle`; skrypt wykona ten sam etap seedowania.
Jeśli chcesz ręcznie ponowić import w lokalnej/testowej bazie:

```bash
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U pogodzinach -d pogodzinach \
  < backend/src/main/resources/db/seed/lublin-demo.sql
# konta demo (tylko lokalnie):
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U pogodzinach -d pogodzinach \
  < backend/src/main/resources/db/seed/lublin-demo-accounts.sql
```

Import jest idempotentny po kluczach źródłowych. Dodaje 74 lokalizacje kampusów i 121 obiektów sportowych.
Nie tworzy dostępnych terminów ani rezerwacji: opublikowane harmonogramy szkolne i historyczne wakacyjne
nie są potwierdzeniem dostępności dla mieszkańców.

Konta demo są w osobnym pliku `lublin-demo-accounts.sql`. Compose ładuje je tylko przy
`SEED_DEMO_ACCOUNTS=true` (domyślnie `false`); `./start.sh` ustawia `true`, bo jest skryptem developerskim.
Z `APP_ENV=production` backend nie wystartuje, jeśli konta demo są w bazie.

Konta demo mają wspólne hasło `demo1234`:

| Email | Rola | Widok |
|---|---|---|
| `mosir@demo.pl` | MOSIR_ADMIN | panel MOSiR (web) |
| `dyrektor@demo.pl` | SCHOOL_DIRECTOR | panel placówki (web) |
| `operator@demo.pl` | SCHOOL_OPERATOR | aplikacja mobilna — kontrola wejścia |
| `anna@demo.pl` | USER | aplikacja mobilna — katalog i rezerwacje |

Hasła w seedzie są zapisane wyłącznie jako hashe PBKDF2. Te konta są przeznaczone do lokalnych testów.

## Swagger UI i testowanie API

Specyfikacja OpenAPI znajduje się w `backend/openapi.yaml` i opisuje endpointy
zaimplementowane na aktualnym branchu. Z katalogu głównego repozytorium uruchom:

```bash
docker compose up -d swagger-ui
```

Otwórz `http://localhost:8083`. Backend powinien działać pod `http://localhost:8080`.
W Swagger UI wybierz **Authorize** i wklej pole `token` z odpowiedzi
`POST /api/v1/auth/login` (bez dodawania prefiksu `Bearer`). Publiczne endpointy,
np. rejestrację, logowanie i katalog obiektów, można wywołać bez autoryzacji.
